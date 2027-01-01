import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fresh, judgedNow, KEEPER, lookTicket, newsText, ownerTicket, portion, pullBody, redTicket, returnBranch, sameLook } from './blueprint.mjs';
import { decideAll } from './decide.mjs';
import { BLUEPRINT, blueprintOf, builderOf, requiredReviews, SETTINGS } from './settings.mjs';

process.env.GITHUB_REPOSITORY = 'somebody/shop-devtools';
delete process.env.TARGET_REPOSITORY; // it wins over GITHUB_REPOSITORY, and agent sessions set it
const from = { version: '0.1.0', commit: 'a'.repeat(40) };
const to = { version: '0.2.0', commit: 'b'.repeat(40) };
const report = (extra) => ({ from, to, write: ['x.md'], remove: [], kept: [], yours: [], cameHome: [], guard: [], ...extra });
const news = [{ repo: 'shop-orders', path: 'docs/lessons/ci/a.md', lesson: true, hash: '1', diff: '# A\n```js\n```\n' }, { repo: 'shop-orders', path: 'tools/x.mjs', source: 'base/tools/x.mjs', lesson: false, hash: '2', diff: '@@\n-a\n+b' }];

test('news go to the keeper once, and again only when they change', () => {
  assert.equal(fresh(news).length, 2);
  const record = judgedNow({ judged: { old: '0' }, waiting: news });
  assert.deepEqual(record, { judged: { old: '0', 'shop-orders:docs/lessons/ci/a.md': '1', 'shop-orders:tools/x.mjs': '2' }, waiting: [] });
  assert.deepEqual(fresh(news, record.judged), []);
  assert.deepEqual(fresh([{ ...news[0], hash: '3' }], record.judged).length, 1);
  assert.equal(judgedNow(record), record, 'nothing to write');
  assert.equal(judgedNow(null), null);
});

test('the keeper reads each piece with its place in the blueprint, and a fence in it breaks nothing', () => {
  const text = newsText(news);
  assert.match(text, /base\/tools\/x\.mjs/);
  assert.match(text, /````markdown\n# A\n```js/);
});

test('a new file is told apart from a change', () => {
  const text = newsText([{ repo: 'shop-orders', path: 'tools/checks/new.mjs', source: null, lesson: false, added: true, hash: 'new', diff: 'export const a = 1;\n' }]);
  assert.match(text, /A new file of the project/);
  assert.match(text, /```mjs\nexport const a/);
});

test('the keeper gets no more than it can judge with care, and nothing is lost', () => {
  const piece = (path, size, added) => ({ repo: 'r', path, hash: '1', added, diff: 'x'.repeat(size) });
  const all = [piece('new', 50, true), piece('large', 500, true), piece('lesson', 60, false)];
  assert.deepEqual(portion(all, 100).map((n) => n.path), ['lesson']);
  assert.deepEqual(portion(all, 120).map((n) => n.path), ['lesson', 'new']);
  let [left, runs] = [all, 0];
  for (; left.length; runs++) { const now = portion(left, 100); left = left.filter((n) => !now.includes(n)); }
  assert.equal(runs, 3, 'also the one that is larger than a portion');
});

test('what the update left alone becomes one ticket with the changes, and long ones are only named', () => {
  assert.equal(lookTicket(report(), 'f'), null);
  const { title, body, labels } = lookTicket(report({ kept: [{ path: 'k.md', why: 'Same lines.', diff: '+k' }], yours: [{ path: 'pom.xml', diff: '+p' }, { path: 'big.java', diff: `+${'x'.repeat(60_000)}` }] }), 'blueprint/f.json');
  assert.ok(title.includes('0.2.0') && labels.includes('agent:ready'));
  assert.ok(body.length < 65_536);
  for (const part of ['k.md', '+k', '+p', 'big.java', 'Too long for here', 'contents/blueprint/f.json']) assert.ok(body.includes(part), part);
});

test('the ticket is written again only for the same step and while nobody works on it', () => {
  const issue = { number: 1, labels: [{ name: 'agent:ready' }], ...lookTicket(report({ yours: [{ path: 'p', diff: '+' }] }), 'f') };
  issue.labels = [{ name: 'agent:ready' }];
  assert.equal(sameLook([issue], from).number, 1);
  assert.equal(sameLook([issue], to), null);
  assert.equal(sameLook([{ ...issue, labels: [{ name: 'agent:working' }] }], from), null);
});

test('a change of the gates waits for the owner, with a link that opens the pull request', () => {
  const { labels, body } = ownerTicket(report({ guard: ['the gate guard itself can only be changed by the owner'] }));
  assert.ok(labels.includes('needs-owner'));
  assert.match(body, /https:\/\/github\.com\/somebody\/shop-devtools\/compare\/main\.\.\.blueprint\/update\?expand=1&title=chore/);
  assert.match(redTicket('0.2.0', 7).body, /#7 closes by itself/);
  if (BLUEPRINT) assert.match(pullBody(report()), /compare\/a+\.\.\.b+/);
});

test('changes go back only to a blueprint of the same owner', () => {
  assert.deepEqual(blueprintOf('Somebody/blue', 'somebody/shop-devtools'), { full: 'somebody/blue', name: 'blue', own: true });
  assert.equal(blueprintOf('other/blue', 'somebody/shop-devtools').own, false);
  assert.equal(blueprintOf(null, 'somebody/x'), null);
});

test('the workflows accept the blueprint only by its name, and only of the same owner', () => {
  if (!SETTINGS.blueprint) return;
  const [owner, name] = SETTINGS.blueprint.split('/');
  const run = (home, ...args) => spawnSync(process.execPath, ['tools/orchestrator/settings.mjs', ...args], { encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: `${home}/devtools` } });
  assert.equal(run(owner, 'check', name).status, 0);
  assert.equal(run('stranger', 'check', name).status, 1);
  assert.equal(run(owner, 'names', name).stdout.trim().split('\n').at(-1), name);
  assert.ok(!run(owner, 'names').stdout.includes(name));
  assert.equal(run(owner, 'blueprint').stdout.trim(), name);
  assert.equal(run('stranger', 'blueprint').stdout.trim(), '');
});

test('in the blueprint the reviewers and the keeper look after the pull requests of this project', () => {
  assert.equal(returnBranch(), 'maintenance/from-shop-devtools-');
  assert.equal(builderOf('blueprint'), KEEPER);
  assert.deepEqual(requiredReviews(['base/tools/x.mjs'], 'blueprint').sort(), ['code-reviewer', 'security-reviewer']);
  const pr = { number: 3, branch: `${returnBranch()}2026-12-30`, kind: 'blueprint', files: ['base/docs/x.md'], checks: 'success', reviews: {}, conflicting: false, createdAt: 0, updatedAt: 0, sameFailureCount: 0 };
  const state = { repo: 'blueprint', enabled: true, now: 1, slots: 2, issues: [], prs: [pr], closedIssues: new Set(), running: [], crashes: new Map(), limit: null };
  assert.deepEqual(decideAll(state).map((a) => [a.role, a.reason]), [['code-reviewer', 'review-needed']]);
  assert.deepEqual(decideAll({ ...state, prs: [{ ...pr, checks: 'failure' }] }).map((a) => a.role), [KEEPER]);
  assert.equal(decideAll({ ...state, prs: [{ ...pr, reviews: { 'code-reviewer': 'success' } }] })[0].type, 'merge');
});

test('the tokens of the sync stay apart, so that without the blueprint everything else goes on', () => {
  for (const file of ['orchestrator', 'blueprint']) {
    const yaml = readFileSync(`.github/workflows/${file}.yml`, 'utf8');
    assert.match(yaml, /id: blueprint\n {8}if: steps\.project\.outputs\.blueprint != ''\n {8}continue-on-error: true/);
    assert.match(yaml, /BLUEPRINT_TOKEN: \$\{\{ steps\.blueprint\.outputs\.token \}\}/);
  }
});
