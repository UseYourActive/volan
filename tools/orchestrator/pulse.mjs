// The clock of the automation. GitHub may start schedules late or not at all, so nothing important depends on them:
// every few minutes (agents/settings.json) a pulse wakes the orchestrator, starts what is due and then starts the next
// pulse (pulse.yml). It is also how the agents hear of checks that ended in another repository: those need no secret and
// start nothing here.
import { crashesOf } from './decide.mjs';
import { all, api, dispatch } from './gh.mjs';
import { LIMIT_PATH, phaseOf } from './limit.mjs';
import { readFile } from './run-store.mjs';
import { kindsIn, REPOSITORIES, SETTINGS } from './settings.mjs';

const MINUTE = 60_000;
const DAY = 24 * 60;
const CODE = ['business-service', 'library', 'test-data', 'web'];
/**
 * Regular work: `every` in minutes. Roles run through scheduled-agents.yml, each time in the next repository of their
 * `kinds` (all without it), so that a project with many repositories does not need many times the plan.
 */
export const REGULAR = [
  { file: 'unstick.yml', every: 30 },
  { file: 'updates.yml', every: 30 },
  { file: 'deploy-test.yml', every: 30 },
  { file: 'ticket-upkeep.yml', every: 2 * 60 },
  { file: 'findings.yml', every: DAY },
  { file: 'pipelines.yml', every: DAY },
  { file: 'blueprint.yml', every: DAY },
  { file: 'whole-project.yml', every: DAY },
  { file: 'scheduled-agents.yml', role: 'improver', every: DAY, kinds: ['devtools'] },
  { file: 'scheduled-agents.yml', role: 'innovator', every: DAY, kinds: ['documentation'] },
  { file: 'scheduled-agents.yml', role: 'release-manager', every: DAY, kinds: CODE },
  { file: 'scheduled-agents.yml', role: 'docs-keeper', every: 7 * DAY },
  { file: 'scheduled-agents.yml', role: 'test-writer', every: 7 * DAY, kinds: CODE },
  { file: 'scheduled-agents.yml', role: 'dependency-auditor', every: 7 * DAY, kinds: CODE },
  { file: 'scheduled-agents.yml', role: 'twelve-factor-auditor', every: 30 * DAY, kinds: ['business-service'] },
];

/** The repository for the next run of a role: the one after `last` in the order of the project; null when it has none. */
export function nextRepository({ kinds }, last, repositories = REPOSITORIES) {
  const fitting = repositories.filter((r) => !kinds || kindsIn(r).some((k) => kinds.includes(k))).map((r) => r.name);
  return fitting[(fitting.indexOf(last) + 1) % fitting.length] ?? null;
}
/** The name of a run of scheduled-agents.yml, and what it says. */
export const runName = (role, repo) => `Scheduled agent · ${role} · ${repo}`;
const readName = (name) => { const [, role, repo] = name.split(' · '); return { role, repo }; };

/** A crashed role has done nothing, so it does not wait for its next day or week: 1 hour, then 2, 4 and at most 24. */
const retryAfter = (count) => Math.min(60 * 2 ** (count - 1), DAY);

/** The newest crash of every regular role, from agent runs as GitHub lists them, newest first. */
export const crashedRoles = (runs) => new Map([...crashesOf(runs).values()].filter((c) => !c.issue && !c.pr).map((c) => [c.role, c]));

/**
 * What to start now. `last` maps the file, or "file role", to the time of its newest run;
 * `crashes` maps a role to its crashes in a row ({ count, last }).
 * While the plan has no capacity (`limit`, limit.mjs) no role starts: the orchestrator tries the plan with one run.
 * Only one role per pulse, so that regular work does not take all places of the tickets at once.
 */
export function due({ now, last, crashes = new Map(), regular = REGULAR, limit = null }) {
  const late = regular.filter((x) => {
    const started = last.get(x.role ? `${x.file} ${x.role}` : x.file) ?? 0;
    const crash = crashes.get(x.role);
    // A start after the crash is the repetition, which may still be running
    if (crash && crash.last > started && now - crash.last >= retryAfter(crash.count) * MINUTE) return true;
    return now - started >= x.every * MINUTE;
  });
  const role = phaseOf(limit, now) === 'over' ? late.find((x) => x.role) : undefined;
  return late.filter((x) => !x.role || x === role);
}

/** Minutes between two pulses in a private repository, where each costs a minute of the plan of GitHub. */
export const PRIVATE_EVERY = 30;

/**
 * Whether the orchestrator has to start a pulse. `runs` are those of pulse.yml, newest first. In a public repository each
 * pulse starts the next one, so one always waits. A private one has no wait timer for that: there everything that
 * happens keeps the clock going, because GitHub's own schedule can leave out many hours.
 */
export function pulseMissing(runs, now) {
  if (runs.some((r) => r.status !== 'completed')) return false;
  return !runs[0]?.repository.private || now - Date.parse(runs[0].created_at) >= PRIVATE_EVERY * MINUTE;
}

/** Starts a pulse when one is missing. Called by the orchestrator, so the two keep each other alive. */
export async function keepPulse() {
  const { workflow_runs: runs } = await api('/{home}/actions/workflows/pulse.yml/runs?per_page=10');
  if (!pulseMissing(runs, Date.now())) return;
  console.log('No pulse is waiting; starting one');
  await dispatch('pulse.yml');
}

async function main() {
  // The environment "pulse" delays the job. Should its timer be missing, wait here, so pulses never race. In a private
  // repository every minute counts and the timer is not offered, so there pulseMissing() says when it is time.
  const run = await api(`/{home}/actions/runs/${process.env.GITHUB_RUN_ID}`);
  const early = Date.parse(run.created_at) + (SETTINGS.pulseMinutes - 1) * MINUTE - Date.now();
  if (early > 0 && !run.repository.private && process.env.PULSE_NOW !== 'true') {
    console.log(`Too early; waiting ${Math.round(early / 1000)} seconds`);
    await new Promise((resolve) => setTimeout(resolve, early));
  }
  const regular = REGULAR.filter((x) => !x.role || nextRepository(x));
  const last = new Map();
  const lastIn = new Map(); // role -> the repository of its newest run
  await Promise.all([...new Set(regular.map((x) => x.file))].map(async (file) => {
    const mine = regular.filter((r) => r.file === file);
    const since = new Date(Date.now() - (Math.max(...mine.map((x) => x.every)) + DAY) * MINUTE).toISOString().slice(0, 10);
    const runs = await all(`/{home}/actions/workflows/${file}/runs?created=>${since}`, 'workflow_runs');
    for (const x of mine) {
      const newest = runs.find((r) => !x.role || readName(r.display_title).role === x.role);
      if (newest) last.set(x.role ? `${file} ${x.role}` : file, Date.parse(newest.created_at));
      if (newest && x.role) lastIn.set(x.role, readName(newest.display_title).repo);
    }
  }));
  const pages = await Promise.all([1, 2, 3].map((page) => api(`/{home}/actions/workflows/agent.yml/runs?status=completed&per_page=100&page=${page}`)));
  const crashes = crashedRoles(pages.flatMap((p) => p.workflow_runs));
  const limit = (await readFile(LIMIT_PATH).catch((error) => console.log(`::warning::${LIMIT_PATH} not read: ${error.message}`)))?.record ?? null;
  const start = [{ file: 'orchestrator.yml' }, ...due({ now: Date.now(), last, crashes, regular, limit })];
  for (const x of start) {
    const { file, role } = x;
    try {
      // A crashed run is repeated where it crashed
      const crash = crashes.get(role);
      const repo = role && (crash?.repo ?? nextRepository(x, lastIn.get(role)));
      await dispatch(file, role ? { role, repo } : {});
      console.log(`Started ${file}${role ? ` for ${role} in ${repo}` : ''}`);
    } catch (error) { // one broken workflow must not stop the clock
      console.log(`::warning::${error.message}`);
    }
  }
}

if (process.argv[1]?.endsWith('pulse.mjs')) await main();
