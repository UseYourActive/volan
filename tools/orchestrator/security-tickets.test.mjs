import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alertsOf, fromGitHub, LOW_OPEN, plan, SCORECARD } from './security-tickets.mjs';

const DAY = 86_400_000;
const NOW = Date.parse('2027-01-20T00:00:00Z');
const alert = (number, extra = {}) => ({ tool: 'CodeQL', number, rule: 'java/sql-injection', name: 'Query built from user input', severity: 'high', file: 'app/A.java', line: 3, message: 'm', url: `u${number}`, ...extra });
const planned = (alerts, extra = {}) => plan({ now: NOW, alerts, tickets: [], accepted: {}, ...extra });

test('alerts of one rule become one ticket with the priority of the worst, for the builder of the repository', () => {
  const [t, ...rest] = planned([alert(1, { severity: 'medium' }), alert(2, { severity: 'critical', file: 'app/B.java' })], { kind: 'business-service' });
  assert.equal(rest.length, 0);
  assert.deepEqual(t.labels, ['security', 'type:bug', 'P0', 'role:backend-developer', 'agent:ready']);
  assert.deepEqual(alertsOf(t.body), [1, 2]);
  assert.match(t.body, /## Where to look\n- `app\/A\.java`\n- `app\/B\.java`/);
  assert.ok(planned([alert(1)], { kind: 'web' })[0].labels.includes('role:frontend-developer'));
});

test('an alert has one ticket; still open a day after it was closed, it gets another', () => {
  const [{ body }] = planned([alert(1)]);
  assert.deepEqual(planned([alert(1)], { tickets: [{ state: 'open', body }] }), []);
  assert.deepEqual(planned([alert(1)], { tickets: [{ state: 'closed', body, closedAt: NOW - DAY / 2 }] }), []);
  assert.equal(planned([alert(1)], { tickets: [{ state: 'closed', body, closedAt: NOW - 2 * DAY }] }).length, 1);
});

test('Scorecard: accepted checks are left out, and a closed ticket waits for the next weekly scan', () => {
  const card = alert(7, { tool: SCORECARD, rule: 'TokenPermissionsID', file: '.github/workflows/a.yml' });
  assert.deepEqual(planned([card], { accepted: { TokenPermissionsID: 'why' } }), []);
  const [{ body }] = planned([card]);
  assert.match(body, /checks\.md \(the check `TokenPermissions`\)/);
  const tickets = [{ state: 'closed', body, closedAt: NOW - 3 * DAY }];
  assert.deepEqual(planned([card], { tickets, scannedAt: NOW - 4 * DAY }), []);
  assert.equal(planned([card], { tickets, scannedAt: NOW - DAY }).length, 1);
});

test('serious alerts have no limit, low ones only a few at once', () => {
  const many = (severity) => Array.from({ length: 6 }, (_, i) => alert(i, { rule: `r${i}`, severity }));
  assert.equal(planned(many('high')).length, 6);
  assert.equal(planned(many('note')).length, LOW_OPEN);
  assert.equal(planned(many('low'), { tickets: [{ state: 'open', body: '', labels: ['P3'] }] }).length, LOW_OPEN - 1);
});

test('an alert of GitHub is shortened to what the ticket needs', () => {
  const a = fromGitHub({ number: 1, html_url: 'u', rule: { id: 'x', severity: 'error', security_severity_level: null }, most_recent_instance: { location: { path: 'a', start_line: 2 }, message: { text: 'two\n lines' } } });
  assert.deepEqual([a.name, a.severity, a.message, a.tool], ['x', 'error', 'two lines', 'CodeQL']);
});
