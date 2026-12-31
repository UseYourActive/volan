import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analysisComment, analysisIn, inOrder, nextStep, versionsOf } from './updates.mjs';

const HOUR = 3_600_000;
const NOW = Date.parse('2027-01-20T12:00:00Z');
const state = (extra = {}) => ({ now: NOW, versions: 'v1', analysis: null, checks: 'pending', runs: [], ticketOpen: false, ...extra });
const failed = (hoursAgo) => ({ status: 'completed', conclusion: 'failure', updatedAt: NOW - hoursAgo * HOUR });

test('a new update is analysed once, also while its checks still run', () => {
  assert.equal(nextStep(state()), 'analyse');
  assert.equal(nextStep(state({ runs: [{ status: 'in_progress' }] })), null);
  assert.equal(nextStep(state({ analysis: { ticket: 5, verdict: 'needs-changes', versions: 'v1' }, checks: 'failure' })), null, 'its ticket is already with a builder');
});

test('an update whose versions changed since the analysis is analysed again', () => {
  assert.equal(nextStep(state({ analysis: { ticket: 5, verdict: 'safe', versions: 'v0' } })), 'analyse');
  const pull = (to) => ({ title: 'Bump the maven-small group', body: `Updates \`org.lib:a\` from 1.0 to ${to}\n` });
  assert.equal(versionsOf(pull('1.1')), versionsOf(pull('1.1')));
  assert.notEqual(versionsOf(pull('1.1')), versionsOf(pull('1.2')));
});

test('a failed analysis is tried again, later each time', () => {
  assert.equal(nextStep(state({ runs: [failed(0.5)] })), null);
  assert.equal(nextStep(state({ runs: [failed(1.1)] })), 'analyse');
  assert.equal(nextStep(state({ runs: [failed(3), failed(5), failed(8)] })), null, 'after three it waits four hours');
  assert.equal(nextStep(state({ runs: Array(12).fill(failed(25)) })), 'analyse', 'never longer than a day');
});

test('an update that was judged safe but fails its checks goes to a builder, once', () => {
  const analysis = { ticket: 5, verdict: 'safe', versions: 'v1' };
  assert.equal(nextStep(state({ analysis, checks: 'failure' })), 'repair');
  assert.equal(nextStep(state({ analysis, checks: 'failure', ticketOpen: true })), null);
  assert.equal(nextStep(state({ analysis, checks: 'success' })), null, 'GitHub merges it by itself');
});

test('only the App can say that an update was analysed', () => {
  const body = analysisComment({ ticket: 58, verdict: 'safe', versions: 'abc123' });
  const by = (login, text = body) => ({ user: { login }, body: text });
  assert.deepEqual(analysisIn([by('app[bot]')], 'app[bot]'), { ticket: 58, verdict: 'safe', versions: 'abc123' });
  assert.equal(analysisIn([by('stranger')], 'app[bot]'), null);
  const newer = by('app[bot]', analysisComment({ ticket: 58, verdict: 'reject', versions: 'def456' }));
  assert.equal(analysisIn([by('app[bot]'), newer], 'app[bot]').verdict, 'reject');
});

test('security updates go first, then the oldest', () => {
  const x = (pr, createdAt, security = false) => ({ pr, createdAt, security });
  assert.deepEqual(inOrder([x(1, 5), x(2, 3), x(3, 9, true)]).map((w) => w.pr), [3, 2, 1]);
});
