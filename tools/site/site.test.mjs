import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { brokenLinks } from './check.mjs';
import { differences, readModel } from './compare.mjs';
import { siteLink } from './links.mjs';
import { sidebar, titleOf } from './pages.mjs';
import { numbers, page, weekStart } from './status.mjs';

const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), 'site-'));
  made.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

test('links that work on GitHub work on the site', () => {
  const link = (href, from = 'decisions/0001-x.md') => siteLink(href, from, (path) => ['docs/architecture/model.c4', 'docs/blueprint/README.md'].includes(path));
  assert.equal(link('../architecture/README.md#parts'), '../architecture/#parts');
  assert.equal(link('README.md'), './');
  assert.equal(link('0002-y.md'), '0002-y.md');
  assert.equal(link('https://example.com/README.md'), 'https://example.com/README.md');
  assert.match(link('../architecture/model.c4'), /^https:\/\/github\.com\/.+\/blob\/main\/docs\/architecture\/model\.c4$/);
  assert.match(link('../blueprint/README.md'), /^https:\/\/github\.com\//);
  assert.equal(link('../nowhere.png'), '../nowhere.png');
});

test('a new document stands in the menu with its title, and an empty folder does not', () => {
  const docs = folder({ 'faults/2026-05-01-late.md': '---\ndate: 2026-05-01\n---\n# Parcels were `late`\n', 'faults/README.md': '# Faults\n', 'changes/README.md': '# Changes\n' });
  const parts = sidebar(docs);
  assert.deepEqual(parts.map((p) => p.text), ['Start here', 'What broke, and why']);
  assert.deepEqual(parts[1].items, [{ text: 'Parcels were late', link: '/faults/2026-05-01-late' }]);
  assert.equal(titleOf('no heading', 'x.md'), 'x.md');
});

test('a dead link, a missing heading and a missing picture are found', () => {
  const dir = folder({
    'index.html': '<a class="x" href="/shop/a">a</a><a href="/shop/a#there">b</a><a href="/shop/a#gone">c</a><a href="/shop/b">d</a><img alt="" src="/shop/p.png"><a href="https://else.where/">e</a>',
    'a.html': '<h2 id="there">There</h2>', 'model/index.html': '<a href="/shop/what">not ours</a>',
  });
  assert.deepEqual(brokenLinks(dir, '/shop/'), ['index.html: /shop/a#gone has no such heading', 'index.html: /shop/b does not exist', 'index.html: /shop/p.png does not exist']);
});

const NOW = Date.parse('2026-05-06T12:00:00Z'); // a Wednesday
const issue = (number, labels, more = {}) => ({ number, repo: 'shop-orders', title: `Ticket ${number}`, html_url: `https://github.com/o/shop-orders/issues/${number}`, state: 'open', created_at: '2026-05-01T00:00:00Z', labels: labels.map((name) => ({ name })), ...more });

test('the status sorts every ticket into one place', () => {
  const closed = (at, more) => ({ state: 'closed', closed_at: at, state_reason: 'completed', ...more });
  const n = numbers([
    issue(1, ['agent:ready', 'P2']), issue(2, ['agent:ready', 'P0']), issue(3, ['agent:ready', 'agent:working']), issue(4, ['needs-owner', 'agent:ready']), issue(5, ['epic']),
    issue(6, [], closed('2026-05-05T00:00:00Z')), issue(7, [], closed('2026-04-29T00:00:00Z')), issue(8, [], closed('2026-05-05T00:00:00Z', { state_reason: 'not_planned' })),
    issue(9, [], closed('2026-05-04T00:00:00Z', { pull_request: { merged_at: '2026-05-04T00:00:00Z' } })), issue(10, []),
  ], NOW);
  const ids = (list) => list.map((i) => i.number);
  assert.deepEqual([n.owner, n.current, n.next, n.done, n.epics].map(ids), [[4], [3], [2, 1], [6, 7], [5]]);
  assert.deepEqual(n.weeks.slice(-2), [{ from: '2026-04-27', done: 1, merged: 0 }, { from: '2026-05-04', done: 1, merged: 1 }]);
  assert.equal(new Date(weekStart(NOW)).toISOString(), '2026-05-04T00:00:00.000Z');
});

test('a title cannot run as a program or break the page', () => {
  const text = page(numbers([issue(1, ['needs-owner'], { title: '{{ alert(1) }} <script>|' }), issue(2, ['epic'], { sub_issues_summary: { total: 4, completed: 1 } })], NOW), { project: 'shop', now: NOW });
  assert.ok(!text.includes('{{') && !text.toLowerCase().includes('<script'), text);
  assert.match(text, /\[orders #1\]/);
  assert.match(text, /1 of 4/);
});

test('without an answer of GitHub the page says so', () => {
  assert.match(page(null, { project: 'shop', now: NOW, reason: 'GitHub answered 502.' }), /numbers are missing\nGitHub answered 502/);
});

test('the model is compared with what there is', () => {
  const model = readModel({
    elements: {
      'shop.orders': { kind: 'service', metadata: { repository: 'shop-orders' } }, 'shop.orders.db': { kind: 'store' }, 'shop.web': { kind: 'client', metadata: { repository: 'shop-web' } },
      catalog: { kind: 'external', metadata: { repository: 'shop-catalog' } }, 'shop.old': { kind: 'service', metadata: { repository: 'shop-old' } },
    },
    relations: { a: { source: { model: 'shop.orders' }, target: { model: 'catalog' } }, b: { source: { model: 'shop.orders' }, target: { model: 'shop.orders.db' } } },
  });
  const real = [
    { name: 'shop-devtools', kind: 'devtools', used: [], offered: [] }, { name: 'shop-orders', kind: 'business-service', used: ['catalog-v1'], offered: ['purchases-v1'] },
    { name: 'shop-web', kind: 'web', used: ['purchases-v1'], offered: [] }, { name: 'shop-prices', kind: 'business-service', used: [], offered: [] },
  ];
  assert.deepEqual(differences(model, real), [
    'shop-web uses the contract purchases-v1, but the model has no relation from it to shop-orders', 'shop-prices runs, but the model does not show it',
    'the model shows shop-old, but the project has no such part',
  ]);
});
