import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { brokenLinks } from './check.mjs';
import { differences, readModel } from './compare.mjs';
import { checkDiagrams, diagramsAsComponents, diagramsIn, lookAt, WRONG } from './diagrams.mjs';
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

const TICKS = '```';

test('a block marked mermaid becomes the component with its text unchanged, any other block stays', () => {
  const md = { renderer: { rules: { fence: (tokens, index, options) => `old ${tokens[index].info} ${options}` } } };
  diagramsAsComponents(md);
  const draw = (info, content) => md.renderer.rules.fence([{ info, content }], 0, 'options');
  const text = 'flowchart LR\n  a["Кола & \'гараж\'"] -->|<b>{{ x }}</b> 100 %| b\n';
  const [, code] = /^<MermaidDiagram code="([^"<>&{]*)" \/>\n$/.exec(draw('mermaid', text));
  assert.equal(decodeURIComponent(code), text);
  assert.equal(draw('js', 'a'), 'old js options');
  assert.equal(draw('', 'a'), 'old  options');
});

test('the diagrams of a document are found with their lines', () => {
  const page = ['# A', `${TICKS}mermaid`, 'flowchart LR', '  a --> b', TICKS, '', `${TICKS}js`, 'x', TICKS, `- ${TICKS}mermaid`, '  pie', `  ${TICKS}`, '> ~~~ mermaid', '> pie', '> ~~~'];
  const found = [{ line: 2, code: 'flowchart LR\n  a --> b' }, { line: 10, code: '  pie' }, { line: 13, code: 'pie' }];
  assert.deepEqual(diagramsIn(page.join('\n')), found);
  assert.deepEqual(diagramsIn(page.join('\r\n')), found);
  assert.deepEqual(diagramsIn(`# A\n\nThe word mermaid.\n${TICKS}js\nx\n${TICKS}\n`), []);
  assert.deepEqual(diagramsIn(`${TICKS}${'`'}md\n${TICKS}mermaid\npie\n${TICKS}\n${TICKS}${'`'}`), [], 'an example of a block is no diagram');
});

test('the check of the diagrams names each broken one, and does not pass when it cannot tell', async () => {
  const diagrams = [{ file: 'a.md', line: 3, code: 'good' }, { file: 'web/b.md', line: 7, code: 'bad' }, { file: 'web/b.md', line: 20, code: 'good' }];
  const draw = async (code) => ([WRONG, 'bad'].includes(code) ? 'Parse error' : null);
  assert.deepEqual(await lookAt(diagrams, draw), { exit: 1, text: 'web/b.md:7 cannot be drawn: Parse error\nLooked at 3 diagrams in 2 files, 1 broken' });
  assert.deepEqual(await lookAt([diagrams[0]], draw), { exit: 0, text: 'Looked at 1 diagrams in 1 files, none broken' });
  assert.equal((await lookAt([], draw)).exit, 1);
  const blind = await lookAt([diagrams[0]], async () => null);
  assert.equal(blind.exit, 1);
  assert.match(blind.text, /accepted the wrong diagram/);
});

test('the check draws the documents of the repository in a page, and says when it could not look', async (t) => {
  const dir = folder({ 'docs/a.md': `# A\n${TICKS}mermaid\ngood\n${TICKS}\n`, 'web/docs/b.md': `${TICKS}mermaid\nbad\n${TICKS}\n`, 'c.txt': `${TICKS}mermaid\nbad\n${TICKS}\n` });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  // Stands for the browser: what the check runs in the page runs here, with a mermaid that refuses two texts
  const ids = [];
  let closed = 0;
  globalThis.document = { getElementById: (id) => id };
  globalThis.mermaid = {
    initialize: () => {},
    async render(id, text, place) {
      assert.equal(place, 'scratch');
      ids.push(id);
      if ([WRONG, 'bad'].includes(text)) throw new Error('Parse error');
    },
  };
  t.after(() => { delete globalThis.document; delete globalThis.mermaid; });
  const browser = (addScriptTag) => async () => ({
    newPage: async () => ({ setContent: async () => {}, addScriptTag, evaluate: async (run, given) => run(given) }),
    close: async () => { closed += 1; },
  });
  assert.deepEqual(await checkDiagrams(dir, browser(async () => {})), { exit: 1, text: 'web/docs/b.md:1 cannot be drawn: Parse error\nLooked at 2 diagrams in 2 files, 1 broken' });
  assert.equal(new Set(ids).size, 3, 'every drawing has its own id');
  assert.deepEqual(await checkDiagrams(dir, browser(async () => { throw new Error('no such file'); })), { exit: 2, text: 'Could not look at the diagrams: no such file' });
  assert.equal(closed, 2, 'the browser is closed, also after a failure');
  const missing = await checkDiagrams(dir, async () => { throw new Error("Chromium distribution 'chrome' is not found at /opt/google/chrome/chrome"); });
  assert.deepEqual(missing, { exit: 2, text: 'Could not look at the diagrams: Chrome is missing on this computer' });
});
