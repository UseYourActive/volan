import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { agentRemedies, failureTitle, OWNER_TITLE, remedies } from './unstick.mjs';

const HOUR = 3_600_000;
const NOW = 1000 * HOUR;
const state = (extra = {}) => ({
  now: NOW, maintenance: [], leftovers: [], workflows: [], openTitles: new Set(), closedAt: new Map(),
  readyTickets: 1, lastMerge: NOW - HOUR, ...extra,
});

test('nothing to do when everything moves', () => {
  assert.deepEqual([remedies(state()), agentRemedies(state())], [[], []]);
});

test('a failed workflow on main runs again once, then becomes one ticket until it is fixed', () => {
  const run = { id: 5, name: 'Nightly', conclusion: 'failure', attempt: 1, createdAt: NOW - HOUR, url: 'u' };
  const at = (extra, more) => remedies(state({ workflows: [{ ...run, ...extra }], ...more }));
  assert.equal(at({})[0].type, 'rerun');
  assert.equal(at({ attempt: 2 })[0].title, failureTitle('Nightly'));
  assert.deepEqual(at({ attempt: 2 }, { openTitles: new Set([failureTitle('Nightly')]) }), []);
  assert.deepEqual(at({ attempt: 2 }, { closedAt: new Map([[failureTitle('Nightly'), NOW]]) }), []);
  assert.deepEqual(at({ conclusion: 'success' }), []);
});

test('branches of closed PRs are deleted', () => {
  assert.deepEqual(remedies(state({ leftovers: ['dependabot/npm/x'] })), [{ type: 'delete-branch', branch: 'dependabot/npm/x' }]);
});

test('a scheduled PR that keeps failing is closed after a day', () => {
  const pr = { number: 9, checks: 'failure', createdAt: NOW - 25 * HOUR };
  assert.equal(remedies(state({ maintenance: [pr] }))[0].type, 'close-pr');
  assert.deepEqual(remedies(state({ maintenance: [{ ...pr, createdAt: NOW - HOUR }] })), []);
});

test('the owner is asked only when nothing was merged for two days, and once', () => {
  const lastMerge = NOW - 49 * HOUR;
  assert.equal(agentRemedies(state({ lastMerge }))[0].type, 'owner');
  assert.deepEqual(agentRemedies(state({ lastMerge, readyTickets: 0 })), []);
  assert.deepEqual(agentRemedies(state({ lastMerge, openTitles: new Set([OWNER_TITLE]) })), []);
});

test('the safety net runs with the rights of the App for every repository', () => {
  const yaml = readFileSync('.github/workflows/unstick.yml', 'utf8');
  assert.match(yaml, /repositories: \$\{\{ steps\.project\.outputs\.names \}\}/);
  assert.match(yaml, /GH_TOKEN: \$\{\{ steps\.app\.outputs\.token \}\}/);
});
