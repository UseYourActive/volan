// Looks after the pull requests of Dependabot in every repository. Those repositories hold no secret of the agents, so the
// analysis is started from here: dependency-analysis.yml reads the release notes and writes the ticket. An update that was
// judged safe but whose checks fail becomes work for a builder. nextStep() is pure (tested).
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools node tools/orchestrator/updates.mjs [--dry-run]
import { createHash } from 'node:crypto';
import { gateState } from './decide.mjs';
import { all, api, dispatch, setLabels } from './gh.mjs';
import { LIMIT_PATH, phaseOf } from './limit.mjs';
import { updates } from './patch-notes.mjs';
import { readFile } from './run-store.mjs';
import { builderOf } from './settings.mjs';
import { dryRun, inEvery } from './tickets.mjs';

const HOUR = 3_600_000;
const BOT = 'dependabot[bot]';
/** Analyses started at once; each uses the plan. */
export const AT_ONCE = 2;

/** The name of a run of dependency-analysis.yml. */
export const runName = (repo, pr) => `Dependency analysis · ${repo} · PR ${pr}`;

/** Which versions a PR brings. Dependabot can add a library to a group, or raise a version, in the same PR. */
export const versionsOf = (pull) => createHash('sha256').update(updates(pull.title, pull.body ?? '').map((u) => `${u.name} ${u.to}`).sort().join('\n') || pull.title)
  .digest('hex').slice(0, 12);

/** The comment that joins the PR and its ticket. */
export const analysisComment = ({ ticket, verdict, versions }) => `Analysis: #${ticket} (${verdict})\n<!-- versions:${versions} -->`;

/** The newest analysis of a PR, from the comments of the App (`bot`). Anybody can comment, so others do not count. */
export function analysisIn(comments, bot) {
  return comments.filter((c) => !bot || c.user?.login === bot).map((c) => /^Analysis: #(\d+) \((safe|needs-changes|reject)\)\n<!-- versions:(\w+) -->$/.exec(c.body?.trim() ?? ''))
    .filter(Boolean).map(([, ticket, verdict, versions]) => ({ ticket: Number(ticket), verdict, versions })).at(-1) ?? null;
}

/**
 * What to do with one PR of Dependabot.
 * @param {object} state now, versions, analysis (analysisIn), checks (gateState), runs (of its analysis, newest first: { status,
 *   conclusion, updatedAt }), ticketOpen
 * @returns {'analyse'|'repair'|null}
 */
export function nextStep({ now, versions, analysis, checks, runs, ticketOpen }) {
  if (analysis?.versions === versions) return analysis.verdict === 'safe' && checks === 'failure' && !ticketOpen ? 'repair' : null;
  if (runs.some((r) => r.status !== 'completed')) return null;
  // A failed analysis is tried again after 1 hour, then 2, 4 and at most 24, for example while the plan is at its limit
  let failed = 0;
  while (runs[failed] && runs[failed].conclusion !== 'success') failed++;
  return failed && now - runs[0].updatedAt < Math.min(2 ** (failed - 1), 24) * HOUR ? null : 'analyse';
}

/** Security updates first, then the oldest. */
export const inOrder = (waiting) => [...waiting].sort((a, b) => Number(b.security) - Number(a.security) || a.createdAt - b.createdAt);

async function repair({ repo, kind, pull, ticket }) {
  console.log(`${repo}#${pull.number}: judged safe, but its checks fail; #${ticket} goes to a builder`);
  if (dryRun) return;
  await api(`/{repo}/issues/${ticket}/comments`, { method: 'POST', body: { body: `The update was judged safe, but its checks fail on #${pull.number}. Make it work in a pull request of this ticket, then close #${pull.number}. If it cannot work here, say so with the failing check, and it is held back.` } });
  await api(`/{repo}/issues/${ticket}`, { method: 'PATCH', body: { state: 'open' } });
  await setLabels(ticket, { add: ['agent:ready', `role:${builderOf(kind, (await all(`/{repo}/pulls/${pull.number}/files`)).map((f) => f.filename))}`] });
}

async function main() {
  const now = Date.now();
  const [limit, { workflow_runs: started }] = await Promise.all([readFile(LIMIT_PATH), api('/{home}/actions/workflows/dependency-analysis.yml/runs?per_page=100')]);
  const waiting = [];
  await inEvery('Updates', async ({ name: repo, kind }) => {
    for (const pull of (await all('/{repo}/pulls?state=open')).filter((p) => p.user.login === BOT)) {
      const [comments, runs, statuses] = await Promise.all([
        all(`/{repo}/issues/${pull.number}/comments`), all(`/{repo}/commits/${pull.head.sha}/check-runs`, 'check_runs'), all(`/{repo}/commits/${pull.head.sha}/statuses`),
      ]);
      const analysis = analysisIn(comments, process.env.AGENT_BOT);
      const step = nextStep({
        now, versions: versionsOf(pull), analysis, checks: gateState(runs, statuses),
        runs: started.filter((r) => r.display_title === runName(repo, pull.number)).map((r) => ({ status: r.status, conclusion: r.conclusion, updatedAt: Date.parse(r.updated_at) })),
        ticketOpen: analysis ? (await api(`/{repo}/issues/${analysis.ticket}`)).state === 'open' : false,
      });
      if (step === 'repair') await repair({ repo, kind, pull, ticket: analysis.ticket });
      if (step === 'analyse') waiting.push({ repo, pr: pull.number, createdAt: Date.parse(pull.created_at), security: /security|vulnerab|CVE-|GHSA-/i.test(`${pull.title} ${pull.labels.map((l) => l.name).join(' ')}`) });
    }
  });
  const free = AT_ONCE - started.filter((r) => r.status !== 'completed').length;
  if (phaseOf(limit?.record, now) !== 'over') return console.log(`The plan has no capacity; ${waiting.length} update(s) wait`);
  for (const { repo, pr } of inOrder(waiting).slice(0, Math.max(0, free))) {
    console.log(`${repo}#${pr}: ${dryRun ? 'would start' : 'starts'} the analysis`);
    if (!dryRun) await dispatch('dependency-analysis.yml', { repo, pr: String(pr) });
  }
  console.log(`${waiting.length} update(s) without an analysis, ${Math.max(0, free)} place(s)`);
}

if (process.argv[1]?.endsWith('updates.mjs') && !process.argv[1].endsWith('held-updates.mjs')) await main();
