import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as blocked from './blocked-by.mjs';
import { decide } from './decide.mjs';
import { repoName } from './gh.mjs';

const issue = (number, extra = {}) => ({ number, id: number * 1000, state: 'open', labels: [], body: '', pr: false, blockedBy: [], ...extra });
const changes = (planned) => [...planned.remove.map((r) => `-${r.number}<${r.blocker}`), ...planned.add.map((a) => `+${a.number}<${a.blocker}:${a.id}`)];

test('each open ticket with the line gets the same tickets in the field; closed ones and tickets without the line stay', () => {
  const issues = [issue(1), issue(2), issue(3, { body: 'Goal\n\nDepends on: #1, #2\n' }), issue(4, { body: 'depends on: #1', state: 'closed' }),
    issue(5, { body: 'Text about #1', blockedBy: [2] })];
  assert.deepEqual(changes(blocked.plan({ issues })), ['+3<1:1000', '+3<2:2000']);
});

test('after a change of the line the field follows: new ones added, removed ones taken away, unchanged ones kept', () => {
  const issues = [issue(1), issue(2), issue(3), issue(4, { body: 'Depends on: #2, #3', blockedBy: [1, 2] }), issue(5, { body: 'Depends on: none', blockedBy: [1] })];
  assert.deepEqual(changes(blocked.plan({ issues })), ['-4<1', '-5<1', '+4<3:3000']);
});

test('a second run sends no change', async () => {
  const issues = [issue(1), issue(2), issue(3, { body: 'Depends on: #1\nDepends on: #2, #1' })];
  const calls = [];
  const call = async (path, options) => calls.push(`${options.method} ${path} ${JSON.stringify(options.body ?? null)}`);
  await blocked.apply(blocked.plan({ issues }), { call, pause: async () => {} });
  assert.deepEqual(calls, ['POST /{repo}/issues/3/dependencies/blocked_by {"issue_id":1000}', 'POST /{repo}/issues/3/dependencies/blocked_by {"issue_id":2000}']);
  issues[2].blockedBy = [1, 2];
  calls.length = 0;
  await blocked.apply(blocked.plan({ issues }), { call, pause: async () => {} });
  assert.deepEqual(calls, []);
});

test('a ticket that depends on itself, on a missing ticket, on a pull request or on an epic gets a warning and no relation', () => {
  const issues = [issue(1), issue(9, { labels: ['epic'] }), issue(7, { pr: true }), issue(3, { body: 'Depends on: #3, #1, #404, #7, #9', blockedBy: [9] })];
  const planned = blocked.plan({ issues });
  assert.deepEqual(changes(planned), ['-3<9', '+3<1:1000']);
  assert.deepEqual(planned.warnings, ['#3 depends on itself', '#3 depends on #404, which is no ticket', '#3 depends on #7, which is no ticket',
    '#3 depends on the epic #9; name its tickets instead']);
});

test('removing uses the id of the blocker; a blocker the list does not know is left alone', async () => {
  const issues = [issue(1), issue(3, { body: 'Depends on: none', blockedBy: [1, 55] })];
  const calls = [];
  await blocked.apply(blocked.plan({ issues }), { call: async (path, o) => calls.push(`${o.method} ${path} ${o.allow}`), pause: async () => {} });
  assert.deepEqual(calls, ['DELETE /{repo}/issues/3/dependencies/blocked_by/1000 404']);
});

test('the state is read from the REST lists of all repositories; only tickets with the line and relations are asked for their blockers', async () => {
  process.env.GITHUB_REPOSITORY = 'o/shop-devtools';
  const item = (number, extra = {}) => ({ number, id: number * 1000, state: 'open', body: '', labels: [], issue_dependencies_summary: { total_blocked_by: 0 }, ...extra });
  const pages = {
    'shop-orders /{repo}/issues?state=all': [item(1, { labels: [{ name: 'epic' }] }), item(2, { pull_request: {} }),
      item(3, { body: 'Depends on: #1, shop-web#8', issue_dependencies_summary: { total_blocked_by: 3 } }), item(4, { issue_dependencies_summary: { total_blocked_by: 1 } })],
    'shop-orders /{repo}/issues/3/dependencies/blocked_by': [{ number: 1, repository_url: 'https://api.github.com/repos/o/shop-orders' },
      { number: 8, repository_url: 'https://api.github.com/repos/o/shop-web' }, { number: 9, repository_url: 'https://api.github.com/repos/x/y' }],
    'shop-web /{repo}/issues?state=all': [item(8)],
  };
  const asked = [];
  const list = async (path) => { asked.push(`${repoName()} ${path}`); return pages[asked.at(-1)]; };
  const [orders, web] = await blocked.readStates(list, [{ name: 'shop-orders' }, { name: 'shop-web' }]);
  assert.deepEqual(asked, Object.keys(pages));
  assert.deepEqual(orders.issues.map((i) => [i.number, i.pr, i.labels.join(), i.blockedBy.join()]), [[1, false, 'epic', ''], [2, true, '', ''], [3, false, '', '1,shop-web#8,y#9'], [4, false, '', '']]);
  assert.deepEqual([[...orders.others.keys()], web.others.has('shop-orders#3')], [['shop-web#8'], true]);
  // The epic is no blocker, the ticket of the other repository stays, the one outside the project is left alone
  assert.deepEqual(changes(blocked.plan(orders)), ['-3<1']);
});

test('a ticket is blocked by one of another repository, with its id', () => {
  const others = new Map([['shop-web#8', { id: 8000, state: 'open', labels: [] }]]);
  const planned = blocked.plan({ repo: 'shop-orders', issues: [issue(3, { body: 'Depends on: shop-web#8, shop-web#404' })], others });
  assert.deepEqual(changes(planned), ['+3<shop-web#8:8000']);
  assert.deepEqual(planned.warnings, ['#3 depends on shop-web#404, which is no ticket']);
});

test('the orchestrator starts the same tickets as before: it reads the line, never the field', () => {
  const ticket = (number, labels, extra = {}) => ({ number, labels, body: `## Where to look\n- \`src/${number}.ts\``, updatedAt: 0, trusted: true, ...extra });
  const issues = [ticket(2, ['agent:ready', 'P0'], { body: 'Depends on: #9' }), ticket(3, ['agent:ready', 'P1'])];
  const state = (list, closed = []) => ({ enabled: true, running: [], now: 1, issues: list, prs: [], closedIssues: new Set(closed) });
  // the field after the upkeep: #2 blocked by #9, #3 shown as blocked by #2 by hand
  const withField = issues.map((i) => ({ ...i, blockedBy: i.number === 2 ? [9] : [2], issue_dependencies_summary: { total_blocked_by: 1 } }));
  assert.deepEqual(decide(state(withField)), decide(state(issues)));
  assert.equal(decide(state(withField)).issue, 3);
  assert.equal(decide(state(withField, [9])).issue, 2);
  assert.doesNotMatch(readFileSync('tools/orchestrator/decide.mjs', 'utf8'), /blocked_by|blockedBy|issue_dependencies/);
});

test('the upkeep runs blocked-by.mjs with the token of the app', () => {
  assert.match(readFileSync('.github/workflows/ticket-upkeep.yml', 'utf8'), /run: node tools\/orchestrator\/blocked-by\.mjs\r?\n\s+env:\r?\n\s+GH_TOKEN: \$\{\{ steps\.app\.outputs\.token \}\}/);
});
