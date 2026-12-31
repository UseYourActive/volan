// The safety net against stuck work: finds things that no other workflow will move again, and moves them.
// remedies() looks at one repository and agentRemedies() at the agents, both pure (tested); the rest reads GitHub and
// carries the remedies out.
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools node tools/orchestrator/unstick.mjs [--dry-run]
import { crashesOf } from './decide.mjs';
import { all, api, home, inRepo } from './gh.mjs';
import { createIssue } from './fields.mjs';
import { REPOSITORIES } from './settings.mjs';

const HOUR = 3_600_000;
const TWO_DAYS = 48 * HOUR;
const CRASHES_IN_A_ROW = 5;
export const OWNER_TITLE = 'The agents need the owner';
/** Workflows whose failure is reported in another way: a crashed agent below, and what GitHub itself runs. */
const NOT_WATCHED = (run) => run.name === 'Agent' || run.path?.startsWith('dynamic/');
export const failureTitle = (name) => `Fix the workflow "${name}" on main`;

/**
 * What is stuck in one repository.
 * @param {object} state now, maintenance (PRs of scheduled agents), leftovers (branch names), workflows (latest
 *   finished run on main), openTitles (Set), closedAt (Map of ticket title to closing time)
 * @returns {object[]} what to do; empty when everything moves
 */
export function remedies(state) {
  const { now } = state;
  const result = [];

  // Nobody waits for these: the next scheduled run starts again from the newest main.
  for (const pr of state.maintenance) {
    if (pr.checks === 'failure' && now - pr.createdAt > 24 * HOUR) {
      result.push({ type: 'close-pr', pr: pr.number, text: 'Still failing after a day. The next scheduled run starts again from the newest `main`.' });
    }
  }

  // Branches whose PR was closed without merging; GitHub deletes only merged ones. The PR can restore its branch.
  for (const branch of state.leftovers) result.push({ type: 'delete-branch', branch });

  for (const run of state.workflows) {
    if (!['failure', 'timed_out', 'startup_failure'].includes(run.conclusion)) continue;
    const title = failureTitle(run.name);
    if ((state.closedAt.get(title) ?? 0) > run.createdAt) continue; // fixed since; waits for its next run
    if (run.attempt === 1 && run.conclusion !== 'startup_failure') result.push({ type: 'rerun', run: run.id, name: run.name });
    else {
      result.push({
        type: 'ticket', title, role: 'debugger',
        text: `The newest run of "${run.name}" on \`main\` failed twice: ${run.url}. Find the cause in its logs and fix it. Do not weaken or remove the check.`,
      });
    }
  }
  return notYetOpen(result, state);
}

const notYetOpen = (found, { openTitles }) => found.filter((x) => !(x.title && openTitles.has(x.title)));

/**
 * What is wrong with the agents themselves; the tickets go into the repository of these tools.
 * @param {object} state now, agentRuns (finished agent runs of all repositories, newest first), openTitles, closedAt,
 *   readyTickets and lastMerge of the whole project
 */
export function agentRemedies(state) {
  const { now } = state;
  const result = [];
  // Agents that crash as soon as they start. When all do, no agent can repair it, so the owner hears of it at once.
  const agentRuns = (state.agentRuns ?? []).filter((r) => r.conclusion !== 'cancelled' && r.conclusion !== 'skipped');
  const crashed = agentRuns.slice(0, CRASHES_IN_A_ROW);
  if (crashed.length === CRASHES_IN_A_ROW && crashed.every((r) => r.conclusion !== 'success')) {
    result.push({
      type: 'owner', title: OWNER_TITLE,
      text: `The last ${CRASHES_IN_A_ROW} agent runs crashed, so no agent can repair this. Newest: ${crashed[0].html_url}. The agents keep trying, at most once an hour per ticket. This ticket can be closed once work continues.`,
    });
    return notYetOpen(result, state);
  }
  for (const { repo, role, issue, pr, count, started } of crashesOf(agentRuns).values()) {
    // Regular work runs once a day or a week, so its first crash counts.
    if ((issue || pr) && count < CRASHES_IN_A_ROW) continue;
    const work = issue ? `${repo}#${issue}` : pr ? `PR ${repo}#${pr}` : `the regular work of ${role} in ${repo}`;
    const title = `Fix the agent runs for ${work}`;
    if ((state.closedAt.get(title) ?? 0) > started) continue; // fixed since; waits for its next run
    result.push({
      type: 'ticket', title, role: 'debugger',
      text: `The newest agent runs for ${work} crashed (${count} in a row) while others work. Find the cause in the logs of the workflow "Agent" and fix it.`,
    });
  }

  // Everything above is work for agents. This is for when the agents themselves do not get anywhere.
  if (state.readyTickets > 0 && now - state.lastMerge > TWO_DAYS) {
    result.push({
      type: 'owner', title: OWNER_TITLE,
      text: 'Nothing was merged for two days although tickets are ready. Usual causes: the plan token has expired (secret `AGENT_PLAN_TOKEN`), the weekly limit of the plan is reached, or the GitHub App lost access. The newest runs of the workflow "Agent" show which one. This ticket can be closed once work continues.',
    });
  }
  return notYetOpen(result, state);
}

function checksOf(runs, statuses) {
  const ci = runs.filter((r) => r.name === 'ci-ok').sort((a, b) => b.id - a.id)[0];
  const guard = statuses.find((s) => s.context === 'gate-guard')?.state;
  if (guard === 'failure' || (ci?.status === 'completed' && ci.conclusion !== 'success')) return 'failure';
  return guard === 'success' && ci?.conclusion === 'success' ? 'success' : 'pending';
}

async function readRepository(now) {
  const [items, pulls, closedPulls, branches, { workflow_runs: runs }, merged] = await Promise.all([
    all('/{repo}/issues?state=all'),
    all('/{repo}/pulls?state=open'),
    all('/{repo}/pulls?state=closed'),
    all('/{repo}/branches'),
    api('/{repo}/actions/runs?branch=main&status=completed&per_page=100'),
    api('/{repo}/commits?sha=main&per_page=1'),
  ]);
  const issues = items.filter((i) => !i.pull_request);
  const newest = new Map();
  for (const r of runs) {
    if (r.event !== 'pull_request' && !['cancelled', 'skipped'].includes(r.conclusion) && !NOT_WATCHED(r) && !newest.has(r.workflow_id)) newest.set(r.workflow_id, r);
  }
  return {
    now,
    maintenance: await Promise.all(pulls.filter((p) => p.head.ref.startsWith('maintenance/')).map(async (p) => {
      const [checks, statuses] = await Promise.all([all(`/{repo}/commits/${p.head.sha}/check-runs`, 'check_runs'), all(`/{repo}/commits/${p.head.sha}/statuses`)]);
      return { number: p.number, createdAt: Date.parse(p.created_at), checks: checksOf(checks, statuses) };
    })),
    leftovers: branches.map((b) => b.name).filter((name) => /^(dependabot|maintenance)\//.test(name)
      && closedPulls.some((p) => p.head.ref === name) && !pulls.some((p) => p.head.ref === name)),
    workflows: [...newest.values()]
      .map((r) => ({ id: r.id, name: r.name, conclusion: r.conclusion, attempt: r.run_attempt, createdAt: Date.parse(r.created_at), url: r.html_url })),
    openTitles: new Set(issues.filter((i) => i.state === 'open').map((i) => i.title)),
    closedAt: new Map(issues.filter((i) => i.closed_at).reverse().map((i) => [i.title, Date.parse(i.closed_at)])),
    readyTickets: issues.filter((i) => i.state === 'open' && i.labels.some((l) => l.name.startsWith('agent:'))).length,
    lastMerge: Date.parse(merged[0].commit.committer.date),
  };
}

async function carryOut(x) {
  const comment = (number, body) => api(`/{repo}/issues/${number}/comments`, { method: 'POST', body: { body } });
  switch (x.type) {
    case 'rerun':
      return api(`/{repo}/actions/runs/${x.run}/rerun-failed-jobs`, { method: 'POST' });
    case 'delete-branch':
      return api(`/{repo}/git/refs/heads/${x.branch}`, { method: 'DELETE', allow: [404, 422] });
    case 'close-pr':
      await comment(x.pr, x.text);
      return api(`/{repo}/pulls/${x.pr}`, { method: 'PATCH', body: { state: 'closed' } });
    case 'ticket':
      return createIssue({
        title: x.title, labels: ['type:bug', 'P0', `role:${x.role}`, 'agent:ready'],
        body: `## Goal\n${x.text}\n\n## Acceptance criteria\n- [ ] The cause is written on this ticket\n- [ ] The workflow succeeds again\n- [ ] A test or check would catch the same cause earlier, where that is possible`,
      });
    case 'owner':
      return createIssue({ title: x.title, labels: ['needs-owner', 'P0'], assignees: [home().split('/')[0]], body: x.text });
    default:
      throw new Error(`Unknown remedy ${x.type}`);
  }
}

if (process.argv[1]?.endsWith('unstick.mjs')) {
  const now = Date.now();
  const found = []; // { repo, remedy }
  const states = new Map();
  let failed = false;
  for (const { name } of REPOSITORIES) {
    try {
      const state = await inRepo(name, () => readRepository(now));
      states.set(name, state);
      found.push(...remedies(state).map((remedy) => ({ repo: name, remedy })));
    } catch (error) { // one repository must not stop the others
      console.log(`::warning::${name} is left out: ${error.message.slice(0, 300)}`);
    }
  }
  const own = home().split('/')[1];
  if (states.has(own)) {
    const { workflow_runs: agentRuns } = await api('/{home}/actions/workflows/agent.yml/runs?status=completed&per_page=100');
    const all = [...states.values()];
    const project = { ...states.get(own), agentRuns, readyTickets: all.reduce((sum, s) => sum + s.readyTickets, 0), lastMerge: Math.max(...all.map((s) => s.lastMerge)) };
    found.push(...agentRemedies(project).map((remedy) => ({ repo: own, remedy })));
  }
  if (!found.length) console.log('Nothing is stuck');
  for (const { repo, remedy } of found) {
    console.log(`${repo}: ${JSON.stringify(remedy)}`);
    if (process.argv.includes('--dry-run')) continue;
    try {
      await inRepo(repo, () => carryOut(remedy));
    } catch (error) { // one failure must not stop the others
      console.log(`::error::${repo}: ${error.message}`);
      failed = true;
    }
  }
  if (failed) process.exitCode = 1;
}
