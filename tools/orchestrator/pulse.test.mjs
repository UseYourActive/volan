import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { crashedRoles, due, nextRepository, PRIVATE_EVERY, pulseMissing, REGULAR, runName } from './pulse.mjs';

const HOUR = 3_600_000;
const NOW = 10_000 * HOUR;
const names = (last) => due({ now: NOW, last: new Map(last) }).map((x) => x.role ?? x.file);
const fresh = REGULAR.map((x) => [x.role ? `${x.file} ${x.role}` : x.file, NOW]);

test('a clock that stands still is started, and in a private repository not too often', () => {
  const run = (minutes, status = 'completed', hidden = false) => ({ status, created_at: new Date(NOW - minutes * 60_000).toISOString(), repository: { private: hidden } });
  assert.equal(pulseMissing([], NOW), true);
  assert.equal(pulseMissing([run(1)], NOW), true);
  assert.equal(pulseMissing([run(1, 'waiting'), run(9)], NOW), false);
  assert.equal(pulseMissing([run(PRIVATE_EVERY - 1, 'completed', true)], NOW), false);
  assert.equal(pulseMissing([run(PRIVATE_EVERY, 'completed', true)], NOW), true);
  assert.equal(pulseMissing([run(500, 'queued', true)], NOW), false);
});

test('starts only what is due', () => {
  assert.deepEqual(names(fresh), []);
  assert.deepEqual(names([...fresh, ['unstick.yml', NOW - HOUR]]), ['unstick.yml']);
  assert.deepEqual(names([...fresh, ['scheduled-agents.yml innovator', NOW - 23 * HOUR]]), []);
  assert.deepEqual(names([...fresh, ['scheduled-agents.yml innovator', NOW - 24 * HOUR]]), ['innovator']);
});

test('starts one role per pulse, also when all have never run', () => {
  assert.deepEqual(names([]), ['unstick.yml', 'updates.yml', 'deploy-test.yml', 'ticket-upkeep.yml', 'findings.yml', 'pipelines.yml', 'blueprint.yml', 'whole-project.yml', 'improver']);
  assert.deepEqual(names([...fresh, ['scheduled-agents.yml improver', 0], ['scheduled-agents.yml innovator', 0]]), ['improver']);
});

test('a crashed role is tried again after an hour, then more and more rarely, at most once a day', () => {
  const started = (hours) => [...fresh, ['scheduled-agents.yml docs-keeper', NOW - hours * HOUR]];
  const roles = (hours, count, crashed = hours) => due({ now: NOW, last: new Map(started(hours)), crashes: new Map([['docs-keeper', { count, last: NOW - crashed * HOUR + 1000 }]]) }).map((x) => x.role);
  assert.deepEqual(roles(0.5, 1), []);
  assert.deepEqual(roles(1.1, 1), ['docs-keeper']);
  assert.deepEqual(roles(3, 3), []);
  assert.deepEqual(roles(4.1, 3), ['docs-keeper']);
  assert.deepEqual(roles(23, 9), []);
  assert.deepEqual(roles(24.1, 9), ['docs-keeper']);
  assert.deepEqual(roles(0.2, 1, 5), [], 'the repetition is running');
});

test('only crashes of regular work since its last success count', () => {
  const run = (role, conclusion, issue = '-') => ({ display_title: `${role} · shop-orders · issue ${issue} · PR - · scheduled`, conclusion, updated_at: '2026-12-26T10:00:00Z' });
  const found = crashedRoles([run('innovator', 'success'), run('innovator', 'failure'), run('docs-keeper', 'failure'), run('docs-keeper', 'failure'), run('test-writer', 'failure', 94)]);
  assert.deepEqual([...found].map(([role, c]) => [role, c.count]), [['docs-keeper', 2]]);
});

test('everything regular can be started by hand, exists, and names its role', () => {
  for (const { file, role } of REGULAR) {
    assert.match(readFileSync(`.github/workflows/${file}`, 'utf8'), /^ {2}workflow_dispatch:/m, file);
    if (role) assert.ok(existsSync(`agents/roles/${role}.md`), role);
  }
  const scheduled = readFileSync('.github/workflows/scheduled-agents.yml', 'utf8');
  assert.ok(scheduled.includes(`run-name: ${runName('${{ inputs.role }}', '${{ inputs.repo }}')}`));
});

test('regular work goes through the fitting repositories in turn', () => {
  const repositories = [{ name: 'd', kind: 'documentation' }, { name: 'a', kind: 'web' }, { name: 'b', kind: 'library' }];
  const next = (kinds, last) => nextRepository({ kinds }, last, repositories);
  assert.deepEqual([next(['web', 'library']), next(['web', 'library'], 'a'), next(['web', 'library'], 'b')], ['a', 'b', 'a']);
  assert.equal(next(['web'], 'gone'), 'a');
  assert.equal(next(undefined, 'd'), 'a');
  assert.equal(next(['gitops']), null);
});

test('a pulse always starts the next one, also after a failure', () => {
  const yaml = readFileSync('.github/workflows/pulse.yml', 'utf8');
  const last = yaml.slice(yaml.indexOf('- name: Next pulse'));
  assert.match(last, /if: always\(\) && !github\.event\.repository\.private/);
  assert.match(last, /for try in \$\(seq 14\)[\s\S]*if gh workflow run pulse\.yml [^\n]*; then exit 0; fi[\s\S]*sleep 240/, 'also when no requests are left for up to an hour');
  assert.match(yaml, /environment: pulse/);
});
