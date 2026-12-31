import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LABELS, missing, plan, REQUIRED_CHECKS, rolesThere } from './setup.mjs';
import { SETTINGS } from './orchestrator/settings.mjs';

const fresh = (extra = {}) => ({
  name: 'shop-orders', kind: 'business-service', private: false, empty: false, settings: {}, workflowRights: { default_workflow_permissions: 'write' },
  labels: ['bug'], rulesets: [], secretScanning: false, alerts: false, approver: false, me: 7, timer: null, variables: [], ...extra,
});
/** The state after all steps were carried out. */
const after = (now) => {
  const { steps } = plan(now);
  const of = (path) => steps.filter((s) => s.path === path).map((s) => s.body);
  return {
    ...now, settings: Object.assign({}, now.settings, ...of('')), workflowRights: of('/actions/permissions/workflow')[0] ?? now.workflowRights, labels: [...now.labels, ...of('/labels').map((l) => l.name)],
    rulesets: [...now.rulesets, ...of('/rulesets')], secretScanning: !now.private, alerts: true, approver: of('/environments/prod').length > 0 || now.approver, timer: of('/environments/pulse')[0]?.wait_timer ?? now.timer,
    variables: [...now.variables, ...of('/actions/variables').map((v) => v.name)],
  };
};

test('a new repository gets labels, protection of main and safe defaults; a second run changes nothing', () => {
  const now = fresh();
  const texts = plan(now).steps.map((s) => s.text).join('\n');
  for (const part of ['label agent:ready', 'main takes only pull requests with green ci-ok and gate-guard', 'may only read', 'key or password']) assert.ok(texts.includes(part), part);
  assert.deepEqual(plan(after(now)), { steps: [], notes: [] });
  const devtools = fresh({ kind: 'devtools' });
  assert.equal(after(devtools).timer, SETTINGS.pulseMinutes);
  assert.deepEqual(plan(after(devtools)), { steps: [], notes: [] });
  for (const kind of ['devtools', 'infrastructure']) {
    assert.deepEqual(plan(fresh({ kind })).steps.find((s) => s.path === '/environments/prod').body.reviewers, [{ type: 'User', id: 7 }]);
  }
});

test('a repository without a commit is not protected yet, or its first push would be refused', () => {
  const { steps, notes } = plan(fresh({ empty: true }));
  assert.ok(!steps.some((s) => s.path === '/rulesets'));
  assert.match(notes[0], /push the first one/);
});

test('a ruleset that is already there is never changed', () => {
  const ruleset = (contexts, extra = {}) => ({ name: 'main', enforcement: 'active', rules: [{ type: 'required_status_checks', parameters: { required_status_checks: contexts.map((context) => ({ context })) } }], ...extra });
  const of = (rulesets) => { const { steps, notes } = plan(fresh({ rulesets })); return [steps.some((s) => s.path === '/rulesets'), notes.join()]; };
  assert.deepEqual(of([ruleset(REQUIRED_CHECKS)]), [false, '']);
  assert.match(of([ruleset(['ci-ok'])])[1], /does not require gate-guard/);
  assert.equal(of([ruleset(['ci-ok'])])[0], false);
  assert.equal(of([ruleset(REQUIRED_CHECKS, { name: 'other', enforcement: 'disabled' })])[0], true, 'a ruleset that is switched off protects nothing');
});

test('a private project is asked for nothing GitHub does not offer it', () => {
  const { steps, notes } = plan(fresh({ private: true, kind: 'devtools' }));
  assert.ok(!steps.some((s) => s.path.startsWith('/environments/') || s.body?.security_and_analysis));
  assert.match(notes.join(), /only while something happens/);
});

test('it says what only a person can do, and never switches the agents on', () => {
  assert.deepEqual(missing({ variables: ['AGENT_APP_ID', 'AGENTS_ENABLED'], secrets: ['AGENT_APP_PRIVATE_KEY', 'AGENT_PLAN_TOKEN'] }), []);
  assert.deepEqual(missing({ variables: [], secrets: ['AGENT_PLAN_TOKEN'] }).map((m) => m.split(' ')[1]), ['AGENT_APP_ID', 'AGENT_APP_PRIVATE_KEY', 'AGENTS_ENABLED']);
  assert.ok(!plan(fresh({ kind: 'devtools' })).steps.some((s) => s.body?.name === 'AGENTS_ENABLED'));
});

test('every label of a role has a role, and GitHub accepts every label', () => {
  for (const [name, [color, description]] of Object.entries(LABELS)) {
    if (name.startsWith('role:')) assert.ok(rolesThere().includes(name.slice(5)), name);
    assert.match(color, /^[0-9a-f]{6}$/);
    assert.ok(description.length <= 100 && name.length <= 50, name);
  }
  const page = readFileSync(new URL('../docs/agents.md', import.meta.url), 'utf8');
  for (const name of Object.keys(LABELS).filter((l) => /^(agent|idea|epic|design|needs)/.test(l))) assert.ok(page.includes(`\`${name}\``), `${name} is not explained in docs/agents.md`);
});

test('the site is published once, and only for a public project', () => {
  const pages = (more) => plan(fresh({ kind: 'documentation', ...more })).steps.filter((s) => s.path === '/pages');
  assert.deepEqual(pages().map((s) => s.body), [{ build_type: 'workflow' }]);
  assert.equal(pages({ pages: true }).length, 0);
  const starts = (more) => plan(fresh({ kind: 'documentation', ...more })).steps.filter((s) => s.path === '/actions/workflows/site.yml/dispatches').length;
  assert.deepEqual([starts({ empty: false }), starts({ empty: true }), starts({ empty: false, pages: true })], [1, 0, 0]);
  assert.equal(pages({ private: true }).length, 0);
  assert.match(plan(fresh({ kind: 'documentation', private: true })).notes.join(), /not published/);
});

test('a repository of the whole project gets what each of its parts needs', () => {
  const { kind, ...rest } = fresh();
  const parts = ['documentation', 'devtools', 'business-service', 'infrastructure'].map((k) => ({ name: `shop-${k}`, kind: k, folder: '' }));
  const now = { ...rest, name: 'shop', kind: 'project', parts };
  const texts = plan(now).steps.map((s) => s.text).join('\n');
  for (const text of ['the pulse beats', '"Deploy" and "Cloud" asks you', 'the site is published', 'variable AGENTS_PARALLEL']) assert.ok(texts.includes(text), text);
  assert.ok(kind);
  assert.equal(plan({ ...now, private: true }).notes.length, 3);
});
