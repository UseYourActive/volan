// Reads the state of every repository of the project (agents/repositories.json), lets decide.mjs choose the next actions
// of each, shares the places for agents between them (share.mjs), carries the actions out, and records why each open
// ticket is or is not being worked on (waiting.mjs). A repository that cannot be read is left out; the others go on.
import { appendFileSync } from 'node:fs';
import { all, api, dispatch, inRepo, repo, repoName, setLabels } from './gh.mjs';
import { reviewsOf } from './merge-reviews.mjs';
import { readPulls } from './pulls.mjs';
import { keepPulse } from './pulse.mjs';
import { beingChanged, counts, crashesOf, decideWithReasons, dependencies, gateState, issueOfBranch, sameFailures, LABEL, parseRun } from './decide.mjs';
import { LIMIT_PATH, startTry } from './limit.mjs';
import { readFile, replaceFile, updateFile } from './run-store.mjs';
import { WAITING_PATH, waitingRecord, waitingTable, worthWriting } from './waiting.mjs';
import { dispatchInputs } from './run-result.mjs';
import { tickCriteria } from './criteria.mjs';
import { mainIsRed, TRAIN_BRANCH, trainMembers, trainText } from './train.mjs';
import { circleComment, circlesOf, decidedAt, handedKeys, handOvers, isAcross, projectGraph, repetitionsOf, reviewOf, sinceDecision, waitGraph, withBlocked } from './circles.mjs';
import { BLUEPRINT, builderOf, kindOf, REPOSITORIES, SETTINGS } from './settings.mjs';
import { returnBranch } from './blueprint.mjs';
import { closedTickets, share } from './share.mjs';
import { filesOfTicket } from './overlap.mjs';

const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
const bot = process.env.AGENT_BOT;
const dryRun = process.argv.includes('--dry-run');
const enabled = process.env.AGENTS_ENABLED === 'true';
const total = Number(process.env.AGENTS_PARALLEL) || 3;
/** The repositories to look after. In the blueprint these are only the pull requests of this project; without a token for it, none. */
const inBlueprint = (name) => Boolean(BLUEPRINT?.own) && name === BLUEPRINT.name;
const WATCHED = [...REPOSITORIES, ...(BLUEPRINT?.own && process.env.BLUEPRINT_TOKEN ? [{ name: BLUEPRINT.name }] : [])];
/** So many repositories are read at the same time; more would run into GitHub's limit for requests at once. */
const AT_ONCE = 4;

async function failedNames(sha) {
  const [runs, statuses] = await Promise.all([all(`/{repo}/commits/${sha}/check-runs`, 'check_runs'), all(`/{repo}/commits/${sha}/statuses`)]);
  const guard = statuses.find((s) => s.context === 'gate-guard')?.state === 'failure' ? ['gate-guard'] : [];
  return [...guard, ...runs.filter((r) => r.conclusion === 'failure' && counts(r.name)).map((r) => r.name)];
}

async function sameFailureCount(number, sha) {
  const commits = (await all(`/{repo}/pulls/${number}/commits`)).map((c) => c.sha).reverse().slice(1, 8);
  const [current, ...earlier] = await Promise.all([sha, ...commits].map(failedNames));
  return sameFailures(current, earlier);
}

// One question for all states: asked state by state, a run that starts in between is in none of the answers, and its
// work would be started twice.
const agentRuns = async () => (await api('/{home}/actions/workflows/agent.yml/runs?per_page=100')).workflow_runs;
const activeRuns = async () => (await agentRuns()).filter((r) => r.status !== 'completed').map((r) => parseRun(r.display_title));

const reviewsIn = (statuses) => Object.fromEntries(statuses.filter((s) => s.context.startsWith('agent-review/'))
  .map((s) => [s.context.slice('agent-review/'.length), s.state]));

/** A PR over REST, in the form of pulls.mjs; only for one that could not be read there. */
async function readAlone(number) {
  const [pr, changed] = await Promise.all([api(`/{repo}/pulls/${number}`), all(`/{repo}/pulls/${number}/files`)]);
  const { sha } = pr.head;
  const [runs, statuses, compare] = await Promise.all([
    all(`/{repo}/commits/${sha}/check-runs`, 'check_runs'),
    all(`/{repo}/commits/${sha}/statuses`),
    api(`/{repo}/compare/main...${sha}`),
  ]);
  return {
    number, sha, runs, statuses, branch: pr.head.ref, files: changed.map((f) => f.filename),
    conflicting: pr.mergeable_state === 'dirty', behind: compare.behind_by > 0, mergeCommit: true,
    createdAt: Date.parse(pr.created_at), updatedAt: Date.parse(pr.updated_at),
  };
}

async function readPr(number, running, known) {
  const { runs, statuses, behind, mergeCommit, ...rest } = known ?? await readAlone(number);
  const common = { ...rest, kind: kindOf(repoName()) };
  if (beingChanged(common, running)) return { ...common, checks: 'working', reviews: {}, behind: false, sameFailureCount: 0 };
  const checks = gateState(runs, statuses);
  return {
    ...common, checks, behind,
    // Only a merge commit can carry the reviews of the commit before it
    reviews: mergeCommit ? await reviewsOf(common.sha, { api, all }) : reviewsIn(statuses),
    sameFailureCount: checks === 'failure' ? await sameFailureCount(number, common.sha) : 0,
  };
}

/** The open merge train (train.mjs). Only a draft PR of the app itself counts, because its text decides what is merged. */
async function readTrain(pulls) {
  const pr = pulls.find((p) => p.draft && p.head.ref.startsWith(TRAIN_BRANCH) && p.user.login === bot
    && p.head.repo?.full_name === repo());
  if (!pr) return null;
  const { sha, ref } = pr.head;
  const [runs, statuses, compare] = await Promise.all([
    all(`/{repo}/commits/${sha}/check-runs`, 'check_runs'),
    all(`/{repo}/commits/${sha}/statuses`),
    api(`/{repo}/compare/main...${sha}`),
  ]);
  return { number: pr.number, branch: ref, members: trainMembers(pr.body), checks: gateState(runs, statuses), onMain: compare.behind_by === 0 };
}

/** Whether main is red: the newest finished run of the pipeline on main failed. A run that is still going counts for nothing yet. */
async function readMainRed() {
  const answer = await api(`/{repo}/actions/workflows/${SETTINGS.pipeline.file}/runs?branch=main&event=push&status=completed&per_page=1`, { allow: [404] });
  return mainIsRed(answer?.workflow_runs[0]);
}

/** The state of the plan's limit (limit.mjs). When it cannot be read nothing is held back; each ticket still rests by itself. */
async function readLimit() {
  const stored = await readFile(LIMIT_PATH).catch((error) => console.log(`::warning::${LIMIT_PATH} not read: ${error.message}`));
  return stored?.record ?? null;
}

/** What all repositories have in common: the agents at work, crashed work and the plan's limit. */
async function readShared() {
  const [running, finished, limit] = await Promise.all([
    activeRuns(), api('/{home}/actions/workflows/agent.yml/runs?status=completed&per_page=100'), readLimit(),
  ]);
  return { running, crashes: crashesOf(finished.workflow_runs), limit };
}

/** The state of one repository; which of the tickets it waits for are closed is added when all are read. */
async function readState(shared) {
  const name = repoName();
  const [openIssues, pulls] = inBlueprint(name)
    ? [[], (await all('/{repo}/pulls?state=open')).filter((p) => p.head.ref.startsWith(returnBranch()))]
    : await Promise.all([all('/{repo}/issues?state=open'), all('/{repo}/pulls?state=open')]);
  const own = pulls.filter((p) => p.head.repo?.full_name === repo() && !p.draft);
  const running = shared.running.filter((r) => r.repo === name);
  const known = await readPulls(own.map((p) => ({ number: p.number, branch: p.head.ref })));
  return {
    repo: name,
    enabled,
    running,
    // The places the other repositories leave; share.mjs chooses when several want the same one
    slots: total - (shared.running.length - running.length),
    now: Date.now(),
    crashes: shared.crashes,
    limit: shared.limit,
    open: new Set(openIssues.map((i) => i.number)),
    issues: openIssues.filter((i) => !i.pull_request).map((i) => ({
      number: i.number,
      title: i.title,
      labels: i.labels.map((l) => l.name),
      body: i.body,
      epic: Boolean(i.parent_issue_url),
      builder: builderOf(kindOf(name), filesOfTicket(i)),
      updatedAt: Date.parse(i.updated_at),
      trusted: TRUSTED.has(i.author_association) || i.user.login === bot,
    })),
    prs: await Promise.all(own.map((p) => readPr(p.number, running, known.get(p.number)))),
    train: await readTrain(pulls),
    mainRed: await readMainRed(),
  };
}

/** The states of all repositories that can be read. */
async function readProject() {
  const shared = await readShared();
  const states = [];
  for (let at = 0; at < WATCHED.length; at += AT_ONCE) {
    states.push(...await Promise.all(WATCHED.slice(at, at + AT_ONCE).map(({ name }) => inRepo(name, () => readState(shared)).catch((error) => {
      console.log(`::warning::${name} is left out: ${error.message.slice(0, 300)}`);
      return null;
    }))));
  }
  const read = states.filter(Boolean);
  const { closed, unknown } = closedTickets(read.map((s) => ({ repo: s.repo, open: s.open, named: s.issues.flatMap((i) => dependencies(i.body, s.repo)) })));
  if (unknown.length) console.log(`::warning::Tickets wait for ${unknown.join(', ')}, whose repository is not in agents/repositories.json or could not be read`);
  for (const s of read) s.closedIssues = closed.get(s.repo);
  return { shared, states: read };
}

/** Merges a PR and closes its ticket. With `sha`, GitHub refuses when the branch has another commit by now. */
async function merge({ pr, issue, sha }) {
  const body = { merge_method: 'squash', commit_message: issue ? `Closes #${issue}` : '', ...(sha ? { sha } : {}) };
  // Right after another merge GitHub still works out whether this one fits, and answers 405 until then
  for (let attempt = 1; ; attempt++) {
    try {
      await api(`/{repo}/pulls/${pr}/merge`, { method: 'PUT', body });
      break;
    } catch (error) {
      if (!sha || attempt === 6 || !/: 405 /.test(error.message)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
  if (!issue) return;
  await setLabels(issue, { remove: [LABEL.working, LABEL.waiting] });
  // The reviewers confirmed every criterion, so they are ticked; the rest of the text stays as it is.
  const ticket = await api(`/{repo}/issues/${issue}`);
  const ticked = tickCriteria(ticket.body);
  const patch = { state: 'closed', state_reason: 'completed', ...(ticked === ticket.body ? {} : { body: ticked }) };
  await api(`/{repo}/issues/${issue}`, { method: 'PATCH', body: patch });
}

/** Merges the approved PRs into a new branch and opens its draft PR, whose checks test them together. */
async function startTrain(members) {
  // A run that was stopped halfway leaves a branch without a PR
  for (const ref of await api(`/{repo}/git/matching-refs/heads/${TRAIN_BRANCH}`)) await api(`/{repo}/git/${ref.ref}`, { method: 'DELETE', allow: [404, 422] });
  const { sha } = (await api('/{repo}/git/ref/heads/main')).object;
  const branch = `${TRAIN_BRANCH}${Date.now()}`;
  await api('/{repo}/git/refs', { method: 'POST', body: { ref: `refs/heads/${branch}`, sha } });
  const joined = [];
  for (const m of members) {
    try {
      await api('/{repo}/merges', { method: 'POST', body: { base: branch, head: m.sha, commit_message: `Test #${m.number} together with others` } });
      joined.push(m);
    } catch (error) {
      // It conflicts with one before it. It stays out; when those have landed, its builder solves the conflict.
      if (!/: 409 /.test(error.message)) throw error;
      console.log(`#${m.number} conflicts with another PR of the train`);
    }
  }
  const title = `Test together: ${joined.map((m) => `#${m.number}`).join(', ')}`;
  return api('/{repo}/pulls', { method: 'POST', body: { title, head: branch, base: 'main', draft: true, body: trainText(joined) } });
}

async function dropTrain({ pr, branch }) {
  await api(`/{repo}/pulls/${pr}`, { method: 'PATCH', body: { state: 'closed' } });
  await api(`/{repo}/git/refs/heads/${branch}`, { method: 'DELETE', allow: [404, 422] });
}

/** The reasons in the summary of this run and, when they changed or got old, in `waiting.json` on the data branch. */
async function recordReasons(reasons, limit) {
  const stored = await readFile(WAITING_PATH).catch((error) => console.log(`::warning::${WAITING_PATH} not read: ${error.message}`));
  const record = waitingRecord(reasons, { now: Date.now(), previous: stored?.record, limit });
  const table = waitingTable(record);
  if (record.limit) console.log(`::notice::${record.limit.text}`);
  console.log(record.tickets.map((t) => `${t.repo}#${t.issue}: ${t.reason}`).join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${record.limit ? `## The agents wait for the plan\n\n${record.limit.text}\n\n` : ''}## Why each open ticket waits\n\n${table}\n`);
  if (dryRun || !worthWriting(record, stored?.record)) return;
  await replaceFile(WAITING_PATH, record, 'chore(runs): why the open tickets wait', stored?.sha ?? null)
    .catch((error) => console.log(`::warning::${WAITING_PATH} not written: ${error.message}`));
}

async function carryOut(action) {
  switch (action.type) {
    case 'run': {
      if (action.issue) await setLabels(action.issue, { add: [LABEL.working], remove: [LABEL.ready, LABEL.waiting] });
      await dispatch('agent.yml', dispatchInputs(action, repoName()));
      // Wait until GitHub lists the run; otherwise the next decision would start the same work again.
      for (let i = 0; i < 15; i++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const seen = await activeRuns();
        if (seen.some((r) => r.repo === repoName() && r.role === action.role && r.issue === action.issue && r.pr === action.pr)) return undefined;
      }
      return console.log('::warning::The new run is not listed yet');
    }
    case 'update-branch':
      return api(`/{repo}/pulls/${action.pr}/update-branch`, { method: 'PUT', body: {} });
    case 'merge':
      return merge(action);
    case 'start-train':
      return startTrain(action.members);
    case 'merge-train':
      // In the order in which they were put together, so that each fits like it did there. When one fails, main has
      // moved on, the train counts as outdated and the rest gets a new one.
      for (const m of action.members) await merge({ pr: m.number, issue: m.issue, sha: m.sha });
      return dropTrain(action);
    case 'drop-train':
      return dropTrain(action);
    default:
      throw new Error(`Unknown action ${action.type}`);
  }
}

/**
 * Tickets that wait for each other, and PRs rejected again for the same reason, go to the ticket writer (circles.mjs).
 * Only PRs that an agent rejected on their newest commit are read, so a quiet day costs no request.
 * @returns {Promise<number[]>} the tickets handed over now
 */
async function handOverStuck(state, reasons) {
  const rejected = state.prs.filter((p) => Object.values(p.reviews ?? {}).includes('failure'));
  const reviewsByPr = new Map(await Promise.all(rejected.map(async (p) => {
    const reviews = (await all(`/{repo}/pulls/${p.number}/reviews`)).filter((r) => !bot || r.user?.login === bot);
    return [p.number, reviews.map((r) => reviewOf(r, p.number)).filter(Boolean)];
  })));
  const comments = new Map();
  const readComments = (numbers) => Promise.all([...new Set(numbers)].filter((n) => n && !comments.has(n))
    .map(async (n) => comments.set(n, await all(`/{repo}/issues/${n}/comments`))));
  await readComments(rejected.map((p) => issueOfBranch(p.branch)));
  const reviews = sinceDecision(state.prs, reviewsByPr, (n) => decidedAt(comments.get(n) ?? [], bot));
  const circles = circlesOf(waitGraph(reasons, state, reviews));
  const repetitions = repetitionsOf(state, reviews);
  await readComments(circles.flatMap((c) => c.tickets));
  const blocked = new Set(state.issues.filter((i) => i.labels.includes(LABEL.blocked)).map((i) => i.number));
  const handed = [];
  for (const h of handOvers({ circles, repetitions }, (n) => handedKeys(comments.get(n) ?? [], bot))) {
    // A blocked ticket is with the ticket writer already; after its decision the finding is handed over.
    if (blocked.has(h.issue)) continue;
    console.log(`To the ticket writer: ${repoName()}#${h.issue} (${h.key})`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## To the ticket writer: ${repoName()}#${h.issue}\n\n${h.comment}\n`);
    try {
      if (!dryRun) {
        await api(`/{repo}/issues/${h.issue}/comments`, { method: 'POST', body: { body: h.comment } });
        await setLabels(h.issue, { add: [LABEL.blocked], remove: [LABEL.working, LABEL.waiting] });
      }
      handed.push(h.issue);
    } catch (error) { // one ticket must not stop the others
      console.log(`::warning::#${h.issue} not handed over: ${error.message}`);
    }
  }
  return handed;
}

/** Tickets of different repositories that wait for each other: the first one goes to the ticket writer, once. */
async function handOverAcross(states) {
  for (const circle of circlesOf(projectGraph(states, dependencies)).filter(isAcross)) {
    const tickets = circle.tickets.map((t) => t.split('#')).map(([name, number]) => ({ name, number: Number(number) }));
    const [first] = tickets;
    const issue = states.find((s) => s.repo === first.name).issues.find((i) => i.number === first.number);
    if (issue.labels.includes(LABEL.blocked)) continue;
    const comments = await Promise.all(tickets.map(({ name, number }) => inRepo(name, () => all(`/{repo}/issues/${number}/comments`))));
    if (comments.some((list) => handedKeys(list, bot).has(circle.key))) continue;
    console.log(`To the ticket writer: ${circle.tickets.join(', ')} wait for each other`);
    if (dryRun) continue;
    await inRepo(first.name, async () => {
      await api(`/{repo}/issues/${first.number}/comments`, { method: 'POST', body: { body: circleComment(circle) } });
      await setLabels(first.number, { add: [LABEL.blocked], remove: [LABEL.working, LABEL.waiting] });
    });
    issue.labels = [...issue.labels.filter((l) => l !== LABEL.working && l !== LABEL.waiting), LABEL.blocked];
  }
}

/** The decision of one repository, after stuck tickets went to the ticket writer: those must not get a builder in the same run. */
async function decideOne(state) {
  const { actions, reasons, warnings } = decideWithReasons(state);
  const handed = await handOverStuck(state, reasons).catch((error) => {
    console.log(`::warning::Waiting tickets of ${state.repo} not checked: ${error.message}`);
    return [];
  });
  if (!handed.length) return { state, actions, reasons, warnings };
  const next = withBlocked(state, handed);
  return { state: next, warnings, ...decideWithReasons(next) };
}

// Agents use the same limit of requests; the rest is left to them. The next pulse looks again.
const { remaining, reset } = (await api('/rate_limit')).resources.core;
const enough = remaining > 700;
console.log(`Requests to GitHub left this hour: ${remaining}`);
if (process.env.BLUEPRINT_ACCESS === 'failure') console.log('::warning::No access to the blueprint; the workflow "Blueprint" tells the owner');
if (!enough) console.log(`::warning::Only ${remaining} requests to GitHub are left until ${new Date(reset * 1000).toISOString()}; waiting`);
if (!enabled) console.log('The agents are switched off (variable AGENTS_ENABLED)');

// After a merge main has changed, and after a train was given up the next one can start, so look again right away.
let latest = null;
for (let step = 0; enough && enabled && step < 5; step++) {
  const { shared, states } = await readProject();
  await handOverAcross(states).catch((error) => console.log(`::warning::Tickets across repositories not checked: ${error.message}`));
  const decided = await Promise.all(states.map((state) => inRepo(state.repo, () => decideOne(state))));
  const decisions = share(decided, { places: total - shared.running.length, total });
  const warnings = decided.flatMap((d) => (d.warnings ?? []).map((w) => `${d.state.repo}${w}`));
  if (step === 0 && warnings.length) {
    for (const w of warnings) console.log(`::warning::${w}`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Lines that cannot be read\n${warnings.map((w) => `- ${w}`).join('\n')}\n`);
  }
  // ticket-upkeep gives every ticket its epic; until then it does not start
  const alone = states.flatMap((s) => s.issues.filter((i) => !i.epic && i.labels.includes(LABEL.ready)).map((i) => `${s.repo}#${i.number}`));
  if (alone.length) {
    console.log(`Without an epic: ${alone.join(', ')}`);
    if (!dryRun && step === 0) await dispatch('ticket-upkeep.yml');
  }
  if (!decisions.some((d) => d.actions.length)) console.log('Nothing to do');
  let again = false;
  let { limit } = shared;
  for (const { state, actions } of decisions) {
    await inRepo(state.repo, async () => {
      for (const action of actions) {
        console.log(`${state.repo}: ${JSON.stringify(action)}`);
        if (dryRun) continue;
        try {
          // Noted before the run starts, so that the next decision does not start a second one
          if (action.probe) limit = await updateFile(LIMIT_PATH, (l) => startTry(l, { ...action, repo: state.repo }, Date.now()), 'chore(runs): one run tries the plan');
          await carryOut(action);
          again ||= ['merge', 'merge-train', 'drop-train'].includes(action.type);
        } catch (error) { // one ticket must not stop the others
          console.log(`::error::${state.repo}: ${error.message}`);
          process.exitCode = 1;
        }
      }
    });
  }
  const titles = new Map(states.flatMap((s) => s.issues.map((i) => [`${s.repo}#${i.number}`, i.title])));
  latest = { limit, reasons: decisions.flatMap((d) => d.reasons.map((r) => ({ ...r, repo: d.state.repo, title: titles.get(`${d.state.repo}#${r.issue}`) }))) };
  if (!again) break;
}
if (latest) await recordReasons(latest.reasons, latest.limit);
if (!dryRun) await keepPulse();
