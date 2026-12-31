// Prepares every repository of the project on GitHub: labels, protection of main, safe defaults, and in this repository
// the timer of the pulse. Safe to repeat: it reads first and changes only what is missing. It never switches the agents
// on and never touches a secret; at the end it says what only a person can do.
// It uses your own sign-in of the program gh, because the App of the agents may not change these settings.
// Usage: node tools/setup.mjs [--dry-run]
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { kindsIn, REPOSITORIES, SETTINGS } from './orchestrator/settings.mjs';

const BUILDERS = ['architect', 'backend-developer', 'debugger', 'docs-keeper', 'document-writer', 'domain-specialist', 'frontend-developer', 'platform-engineer', 'test-writer'];
/** name: [colour, what it means]; docs/agents.md explains them. */
export const LABELS = {
  idea: ['fbca04', 'Raw idea; the ticket writer makes tickets of it'],
  'idea:proposed': ['fef2c0', 'Proposed by an agent; waits for the judge'],
  epic: ['3e4b9e', 'A bigger goal; its tickets are sub-issues'],
  improvement: ['84b6eb', 'Came from the idea agent'],
  'needs-owner': ['e11d21', 'Only the owner can do this'],
  'agent:ready': ['0e8a16', 'Complete; an agent may start'],
  'agent:working': ['1d76db', 'An agent has started it'],
  'agent:waiting': ['d4c5f9', 'Out of tokens or stopped; tried again by itself'],
  'agent:blocked': ['f9d0c4', 'Cannot be finished as written; the ticket writer decides'],
  'design:mockup': ['f9d0c4', 'A new page: the designer draws it before it is built'],
  'design:system': ['c2e0c6', 'A larger ticket for a service: the architect plans it before it is built'],
  security: ['b60205', 'A finding about security'],
  sonarqube: ['4e9bcd', 'A finding of SonarQube; after all other work'],
  'slow-job': ['fbca04', 'A job of the checks takes longer than its budget'],
  'unreliable-test': ['d93f0b', 'A test that fails only sometimes'],
  'type:feature': ['a2eeef', ''], 'type:bug': ['d73a4a', ''], 'type:decision': ['c2e0c6', ''], 'type:dependency': ['0366d6', ''],
  P0: ['b60205', 'Most urgent'], P1: ['d93f0b', ''], P2: ['fbca04', ''], P3: ['c5def5', 'Least urgent'],
  ...Object.fromEntries(BUILDERS.map((r) => [`role:${r}`, ['5319e7', '']])),
};

export const REQUIRED_CHECKS = ['ci-ok', 'gate-guard'];
const RULESET = {
  name: 'main', target: 'branch', enforcement: 'active', bypass_actors: [], conditions: { ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] } },
  rules: [
    { type: 'deletion' }, { type: 'non_fast_forward' },
    { type: 'pull_request', parameters: { required_approving_review_count: 0, dismiss_stale_reviews_on_push: false, require_code_owner_review: false, require_last_push_approval: false, required_review_thread_resolution: false } },
    { type: 'required_status_checks', parameters: { strict_required_status_checks_policy: false, required_status_checks: REQUIRED_CHECKS.map((context) => ({ context })) } },
  ],
};
const MERGING = { allow_squash_merge: true, allow_merge_commit: false, allow_rebase_merge: false, delete_branch_on_merge: true, allow_auto_merge: true };
const VARIABLES = { AGENTS_PARALLEL: '6' };
/** Where something changes production, and the workflow that does it. */
const PRODUCTION = { devtools: 'Deploy', infrastructure: 'Cloud' };
export const NEEDED = { variables: ['AGENT_APP_ID'], secrets: ['AGENT_APP_PRIVATE_KEY', 'AGENT_PLAN_TOKEN'] };

/**
 * What is missing in one repository.
 * @param {object} now name, kind, private, empty (no commit yet), settings, workflowRights, labels (names), rulesets (in
 *   full), secretScanning, alerts; approver (does production ask somebody), pages (is a site published), me (the number of the signed-in user); for devtools also timer (minutes
 *   or null) and variables (names)
 * @returns {{ steps: { text, method, path, body }[], notes: string[] }}
 */
export function plan(now) {
  const steps = [];
  const notes = [];
  const add = (text, method, path, body) => steps.push({ text, method, path, body });
  if (Object.entries(MERGING).some(([k, v]) => now.settings[k] !== v)) add('merging: one commit per pull request, by itself when it is green, and the branch is deleted', 'PATCH', '', MERGING);
  if (now.workflowRights.default_workflow_permissions !== 'read' || now.workflowRights.can_approve_pull_request_reviews) {
    add('workflows may only read unless they say otherwise', 'PUT', '/actions/permissions/workflow', { default_workflow_permissions: 'read', can_approve_pull_request_reviews: false });
  }
  for (const [name, [color, description]] of Object.entries(LABELS)) if (!now.labels.includes(name)) add(`label ${name}`, 'POST', '/labels', { name, color, description });

  const checks = now.rulesets.filter((r) => r.enforcement === 'active')
    .flatMap((r) => r.rules.filter((x) => x.type === 'required_status_checks').flatMap((x) => x.parameters.required_status_checks.map((c) => c.context)));
  if (REQUIRED_CHECKS.some((c) => !checks.includes(c))) {
    const own = now.rulesets.find((r) => r.name === RULESET.name);
    if (now.empty) notes.push('has no commit yet: push the first one, then run this again to protect main');
    else if (own) notes.push(`has a ruleset "${RULESET.name}" that does not require ${REQUIRED_CHECKS.filter((c) => !checks.includes(c)).join(' and ')}: add it there by hand`);
    else add(`main takes only pull requests with green ${REQUIRED_CHECKS.join(' and ')}`, 'POST', '/rulesets', RULESET);
  }
  if (!now.alerts) add('alerts about libraries with known holes', 'PUT', '/vulnerability-alerts');
  if (!now.private && !now.secretScanning) {
    add('a push with a key or password is refused', 'PATCH', '', { security_and_analysis: { secret_scanning: { status: 'enabled' }, secret_scanning_push_protection: { status: 'enabled' } } });
  }
  const kinds = kindsIn(now);
  const production = Object.keys(PRODUCTION).filter((k) => kinds.includes(k)).map((k) => `"${PRODUCTION[k]}"`).join(' and ');
  if (production) {
    if (now.private) notes.push(`is private: GitHub cannot ask for an approval there, so ${production} changes production at once`);
    else if (!now.approver) add(`${production} asks you before it changes production`, 'PUT', '/environments/prod', { reviewers: [{ type: 'User', id: now.me }] });
  }
  if (kinds.includes('documentation') && !now.pages) {
    if (now.private) notes.push('is private: its site is not published; `npm start` there shows it');
    else {
      add('the site is published by the workflow "Site"', 'POST', '/pages', { build_type: 'workflow' });
      // The first push started it before there was a place to publish to.
      if (!now.empty) add('the site is published for the first time', 'POST', '/actions/workflows/site.yml/dispatches', { ref: now.settings.default_branch ?? 'main' });
    }
  }
  if (kinds.includes('devtools')) {
    if (now.private) notes.push('is private: GitHub offers no wait timer there, so the pulse beats only while something happens (at most every 30 minutes); after a quiet time wake it with Actions → Pulse → Run workflow');
    else if (now.timer !== SETTINGS.pulseMinutes) add(`the pulse beats every ${SETTINGS.pulseMinutes} minutes`, 'PUT', '/environments/pulse', { wait_timer: SETTINGS.pulseMinutes });
    for (const [name, value] of Object.entries(VARIABLES)) if (!now.variables.includes(name)) add(`variable ${name} = ${value}`, 'POST', '/actions/variables', { name, value });
  }
  return { steps, notes };
}

/** What only a person can do, from the names of the variables and secrets of this repository. */
export function missing({ variables, secrets }) {
  return [
    ...NEEDED.variables.filter((v) => !variables.includes(v)).map((v) => `variable ${v}`),
    ...NEEDED.secrets.filter((s) => !secrets.includes(s)).map((s) => `secret ${s}`),
    ...(variables.includes('AGENTS_ENABLED') ? [] : ['variable AGENTS_ENABLED = true, last of all: it switches the agents on']),
  ];
}

/** Calls gh; `allow` names answers of GitHub that mean "not there" and give null. */
const gh = (method, path, { body, allow = [] } = {}) => new Promise((resolve, reject) => {
  const child = execFile('gh', ['api', '-X', method, path, ...(body ? ['--input', '-'] : [])], { maxBuffer: 32 * 1024 * 1024 }, (error, out, err) => {
    if (!error) return resolve(out.trim() ? JSON.parse(out) : {});
    const status = Number(/HTTP (\d{3})/.exec(err)?.[1]);
    return allow.includes(status) ? resolve(null) : reject(new Error(`${method} ${path}: ${err.trim() || error.message}`));
  });
  child.stdin.on('error', () => {}); // gh ended before it read the text; its own message says why
  child.stdin.end(body ? JSON.stringify(body) : '');
});

async function read(owner, repository) {
  const { name } = repository;
  const kinds = kindsIn(repository);
  const at = `repos/${owner}/${name}`;
  const settings = await gh('GET', at, { allow: [404] });
  if (!settings) return null;
  const devtools = kinds.includes('devtools');
  const [workflowRights, labels, rulesets, alerts, commits, production, pages, environment, variables] = await Promise.all([
    gh('GET', `${at}/actions/permissions/workflow`), gh('GET', `${at}/labels?per_page=100`), gh('GET', `${at}/rulesets`, { allow: [403] }),
    gh('GET', `${at}/vulnerability-alerts`, { allow: [404] }), gh('GET', `${at}/commits?per_page=1`, { allow: [409] }), gh('GET', `${at}/environments/prod`, { allow: [404] }),
    kinds.includes('documentation') ? gh('GET', `${at}/pages`, { allow: [404] }) : null,
    devtools ? gh('GET', `${at}/environments/pulse`, { allow: [404] }) : null, devtools ? gh('GET', `${at}/actions/variables?per_page=30`) : null,
  ]);
  return {
    ...repository, private: settings.private, empty: !commits, settings, workflowRights, labels: labels.map((l) => l.name), alerts: Boolean(alerts), pages: Boolean(pages),
    rulesets: await Promise.all((rulesets ?? []).filter((r) => r.target === 'branch').map((r) => gh('GET', `${at}/rulesets/${r.id}`))),
    secretScanning: settings.security_and_analysis?.secret_scanning_push_protection?.status === 'enabled',
    approver: Boolean(production?.protection_rules?.some((r) => r.type === 'required_reviewers')),
    timer: environment?.protection_rules?.find((r) => r.type === 'wait_timer')?.wait_timer ?? null,
    variables: variables?.variables.map((v) => v.name) ?? [],
  };
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const { owner: { login: owner }, name: own } = JSON.parse(await new Promise((resolve, reject) => {
    execFile('gh', ['repo', 'view', '--json', 'owner,name'], (error, out, err) => (error ? reject(new Error(err.trim() || error.message)) : resolve(out)));
  }));
  const [{ id: me }, ...states] = await Promise.all([gh('GET', 'user'), ...REPOSITORIES.map((r) => read(owner, r))]);
  let failed = false;
  for (const [i, { name }] of REPOSITORIES.entries()) {
    const now = states[i];
    if (!now) { console.log(`\n${name}: is not on GitHub yet, or your sign-in may not see it`); continue; }
    const { steps, notes } = plan({ ...now, me });
    console.log(`\n${name}: ${steps.length ? '' : 'nothing to change'}`);
    for (const s of steps) {
      try {
        if (!dryRun) await gh(s.method, `repos/${owner}/${name}${s.path}`, { body: s.body });
        console.log(`  ${dryRun ? 'would set' : 'set'}: ${s.text}`);
      } catch (error) { // the other steps can still help
        console.log(`  did not work: ${s.text} (${error.message})`);
        failed = true;
      }
    }
    for (const note of notes) console.log(`  note: ${note}`);
  }
  // A repository nobody listed gets no agents, and nothing else would say so.
  const prefix = own.endsWith('-devtools') ? own.replace(/devtools$/, '') : '';
  const others = (await gh('GET', `user/repos?affiliation=owner&per_page=100&sort=pushed`)).filter((r) => r.owner.login === owner && r.name.startsWith(prefix) && !REPOSITORIES.some((x) => x.name === r.name));
  if (prefix && others.length) console.log(`\nNot in agents/repositories.json, so without agents: ${others.map((r) => r.name).join(', ')}`);
  const [{ variables }, { secrets }] = await Promise.all([gh('GET', `repos/${owner}/${own}/actions/variables?per_page=30`), gh('GET', `repos/${owner}/${own}/actions/secrets?per_page=100`)]);
  const left = missing({ variables: variables.map((v) => v.name), secrets: secrets.map((s) => s.name) });
  if (left.length) console.log(`\nOnly you can add these (Settings → Secrets and variables → Actions of ${own}):\n${left.map((l) => `  ${l}`).join('\n')}`);
  if (failed) process.exitCode = 1;
}

/** The roles whose names are labels; tested against agents/roles. */
export const rolesThere = () => readdirSync(new URL('../agents/roles/', import.meta.url)).map((f) => f.replace(/\.md$/, ''));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
