// Copies the line "Depends on: #1, shop-orders#2" of every open ticket of every repository into the field "blocked by" of GitHub, so that a ticket's
// page shows what blocks it and what it blocks, and lists can filter by it. The line stays the source: the orchestrator
// reads it with dependencies() and never the field. Only tickets with the line are touched; their field is made equal to
// the line, so a relation the line no longer names is removed and a second run changes nothing. A ticket that names
// itself, a missing ticket (or a pull request) or an epic gets a warning in the summary instead of a relation.
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools node tools/orchestrator/blocked-by.mjs [--dry-run]
import { appendFileSync } from 'node:fs';
import { api, all, inRepo, repoName } from './gh.mjs';
import { dependencies } from './decide.mjs';
import { EPIC } from './epics.mjs';
import { REPOSITORIES } from './settings.mjs';

/** True when the text has a line "Depends on:", even one that names no ticket ("Depends on: none"). */
export const hasLine = (body) => /^depends on:/im.test(body ?? '');

/**
 * @param {object} state repo (its name), issues ({ number, id, state, labels, body, pr, blockedBy: names as dependencies()
 *   gives them }), others (Map of such a name to the issue of another repository)
 * @returns {{ add: object[], remove: object[], warnings: string[] }} add/remove: { number, blocker, id } with the id of the blocker
 */
export function plan({ repo, issues, others = new Map() }) {
  const byNumber = new Map([...issues.map((i) => [i.number, i]), ...others]);
  const ref = (n) => (typeof n === 'number' ? `#${n}` : n);
  const add = [];
  const remove = [];
  const warnings = [];
  for (const issue of issues.filter((i) => i.state === 'open' && !i.pr && hasLine(i.body))) {
    const wanted = [];
    for (const n of new Set(dependencies(issue.body, repo))) {
      const other = byNumber.get(n);
      if (n === issue.number) warnings.push(`#${issue.number} depends on itself`);
      else if (!other || other.pr) warnings.push(`#${issue.number} depends on ${ref(n)}, which is no ticket`);
      else if (other.labels.includes(EPIC)) warnings.push(`#${issue.number} depends on the epic ${ref(n)}; name its tickets instead`);
      else wanted.push(n);
    }
    const current = issue.blockedBy ?? [];
    for (const n of wanted.filter((w) => !current.includes(w))) add.push({ number: issue.number, blocker: n, id: byNumber.get(n).id });
    for (const n of current.filter((c) => !wanted.includes(c) && byNumber.has(c))) remove.push({ number: issue.number, blocker: n, id: byNumber.get(n).id });
  }
  return { add, remove, warnings };
}

/** Carries out a plan, one change a second (GitHub allows about 80 changes a minute). */
export async function apply(planned, { call, pause = () => new Promise((r) => setTimeout(r, 1000)) }) {
  for (const r of planned.remove) {
    await call(`/{repo}/issues/${r.number}/dependencies/blocked_by/${r.id}`, { method: 'DELETE', allow: [404] });
    await pause();
  }
  for (const a of planned.add) {
    await call(`/{repo}/issues/${a.number}/dependencies/blocked_by`, { method: 'POST', body: { issue_id: a.id } });
    await pause();
  }
}

/** A ticket as plan() needs it, from an issue of the REST list. */
export function issueOf(item) {
  return {
    number: item.number, id: item.id, state: item.state, body: item.body ?? '', pr: Boolean(item.pull_request),
    labels: item.labels.map((l) => (typeof l === 'string' ? l : l.name)),
    blocked: item.issue_dependencies_summary?.total_blocked_by ?? 0, blockedBy: [],
  };
}

/** The name dependencies() gives a blocker, from its address on GitHub. */
function nameOf(blocker, own) {
  const name = blocker.repository_url?.split('/').at(-1);
  return name && name !== own ? `${name}#${blocker.number}` : blocker.number;
}

/**
 * Reads the issues of every repository and, for open tickets with the line that have relations, the tickets that block
 * them. A blocker outside the project is left out by plan(), so it stays.
 * @returns {Promise<{ repo: string, issues: object[], others: Map<string, object> }[]>}
 */
export async function readStates(list = all, repositories = REPOSITORIES) {
  const states = [];
  for (const { name } of repositories) {
    states.push(await inRepo(name, async () => {
      const issues = (await list('/{repo}/issues?state=all')).map(issueOf);
      for (const i of issues.filter((x) => x.state === 'open' && !x.pr && hasLine(x.body) && x.blocked > 0)) {
        i.blockedBy = (await list(`/{repo}/issues/${i.number}/dependencies/blocked_by`)).map((b) => nameOf(b, repoName()));
      }
      return { repo: name, issues };
    }));
  }
  const everything = states.flatMap((s) => s.issues.map((i) => [`${s.repo}#${i.number}`, i]));
  return states.map((s) => ({ ...s, others: new Map(everything.filter(([name]) => !name.startsWith(`${s.repo}#`))) }));
}

if (process.argv[1]?.endsWith('blocked-by.mjs')) {
  const dryRun = process.argv.includes('--dry-run');
  for (const state of await readStates()) {
    const planned = plan(state);
    for (const r of planned.remove) console.log(`${state.repo}#${r.number} no longer blocked by ${r.blocker}`);
    for (const a of planned.add) console.log(`${state.repo}#${a.number} blocked by ${a.blocker}`);
    if (!dryRun) await inRepo(state.repo, () => apply(planned, { call: api }));
    const lines = [`${dryRun ? 'Planned' : 'Done'}: ${planned.add.length} relations added, ${planned.remove.length} removed`,
      ...planned.warnings.map((w) => `Warning: ${w}`)];
    console.log(lines.join('\n'));
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Dependencies of the tickets of ${state.repo}\n${lines.map((l) => `- ${l}`).join('\n')}\n`);
  }
}
