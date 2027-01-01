// Every check gets one repository that is fine and one that breaks each of its rules on purpose.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as commits from './commits.mjs';
import * as documents from './documents.mjs';
import * as held from './held.mjs';
import * as lessons from './lessons.mjs';
import * as links from './links.mjs';
import * as migrations from './migrations.mjs';
import * as processes from './processes.mjs';
import * as secrets from './secrets.mjs';
import * as startFile from './start-file.mjs';
import * as workflows from './workflows.mjs';

const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const git = (dir, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

function repo(contents) {
  const dir = mkdtempSync(join(tmpdir(), 'checks-'));
  made.push(dir);
  git(dir, 'init', '-q', '-b', 'main');
  write(dir, contents);
  return dir;
}
function write(dir, contents) {
  for (const [file, text] of Object.entries(contents)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
}
const clean = (check, contents) => assert.deepEqual(check(repo(contents)).problems, []);
function broken(check, contents, ...expected) {
  const found = check(repo(contents)).problems.map((p) => `${p.file}:${p.line ?? 1} ${p.text}`);
  for (const pattern of expected) assert.ok(found.some((f) => pattern.test(f)), `${pattern} not in\n${found.join('\n')}`);
  assert.equal(found.length, expected.length, found.join('\n'));
}

test('start file: one page, filled in', () => {
  clean(startFile.check, { 'AGENTS.md': '# shop\n' });
  broken(startFile.check, {}, /missing/);
  broken(startFile.check, { 'AGENTS.md': 'x\n'.repeat(101), 'docs/a.md': 'for __PROJECT__\n' }, /101 lines/, /__PROJECT__/);
});

const lesson = (title, body) => `---\ndate: 2026-12-30\n---\n# ${title}\n\n${body}\n`;
test('lessons: date, heading of its own, rule, five lines', () => {
  clean(lessons.check, { 'docs/lessons/README.md': '# Lessons\n', 'docs/lessons/ci/a.md': lesson('A', 'It broke.\n**Rule:** do this.') });
  broken(lessons.check, {
    'docs/lessons/ci/a.md': lesson('A', 'No rule here.'),
    'docs/lessons/ci/b.md': lesson('a', '**Rule:** x\n1\n2\n3\n4\n5'),
    'docs/lessons/c.md': lesson('C', '**Rule:** x'),
    'docs/lessons/ci/d.md': '# No date\n',
  }, /a\.md.*Rule/, /b\.md.*five/, /b\.md.*same heading/, /c\.md.*belongs/, /d\.md.*date/);
  assert.ok(lessons.check(repo({ 'a.md': '' })).skipped);
});

test('links: targets exist, code is left alone', () => {
  clean(links.check, { 'a.md': '[b](docs/b.md#x) [web](https://example.com) `[c](no.md)`\n```\n[d](no.md)\n```\n[e](#top)\n', 'docs/b.md': '[a](../a.md)' });
  broken(links.check, { 'a.md': 'one\n[b](docs/none.md)' }, /a\.md:2 .*none\.md/);
});

const decision = '---\nstatus: accepted\ndate: 2026-12-30\n---\n# X\n\n## Problem\nP\n\n## What matters\n1. W\n\n## Decision\nD\n\n## Rejected\n- R\n\n## Price\nP\n\n## Look again when\nL\n';
test('documents: complete, numbered, no gaps', () => {
  clean(documents.check, { 'docs/decisions/0001-x.md': decision, 'docs/decisions/README.md': 'anything' });
  broken(documents.check, {
    'docs/decisions/0001-x.md': decision.replace('accepted', 'maybe'),
    'docs/decisions/0001-y.md': decision,
    'docs/decisions/z.md': decision.replace('## Price\nP\n\n', '').replace('\nD\n', '\n\n'),
    'docs/decisions/0002-q.md': decision.replace('\nL\n', '\n<an event, not someday>\n'),
  }, /0001-x.*maybe/, /0001-y.*same number/, /z\.md.*named/, /z\.md.*no part "## Price"/, /z\.md.*"## Decision" is empty/, /0002-q.*gap/);
});

const sql = '-- orders need a table\nCREATE TABLE IF NOT EXISTS t_order (id BIGINT NOT NULL);\n';
// A small process: start, a decision with two ways, two steps, end. Each change below breaks one rule.
const sending = (change = (s) => s) => {
  const nodes = [['s', 'startEvent', 'Order wanted', 36], ['q', 'exclusiveGateway', 'In stock?', 50], ['a', 'task', 'Pack &amp; send', 100], ['b', 'userTask', 'Ask the maker', 100], ['e', 'endEvent', 'Done', 36]];
  const ways = [['s', 'q'], ['q', 'a', 'Yes'], ['q', 'b', 'No'], ['a', 'e'], ['b', 'e']];
  return change(['<definitions xmlns:bpmn="x"><bpmn:process id="p">',
    ...nodes.map(([id, type, name]) => '<bpmn:' + type + ' id="' + id + '" name="' + name + '" />'),
    ...ways.map(([from, to, name]) => '<bpmn:sequenceFlow id="' + from + to + '"' + (name ? ' name="' + name + '"' : '') + ' sourceRef="' + from + '" targetRef="' + to + '" />'),
    '</bpmn:process><bpmndi:BPMNDiagram><bpmndi:BPMNPlane>',
    ...nodes.map(([id, , , size], i) => '<bpmndi:BPMNShape id="' + id + '_di" bpmnElement="' + id + '"><dc:Bounds x="' + i * 150 + '" y="0" width="' + size + '" height="' + Math.min(size, 60) + '" /></bpmndi:BPMNShape>'),
    ...ways.map(([from, to]) => '<bpmndi:BPMNEdge id="' + from + to + '_di" bpmnElement="' + from + to + '"><di:waypoint x="0" y="0" /><di:waypoint x="150" y="0" /></bpmndi:BPMNEdge>'),
    '</bpmndi:BPMNPlane></bpmndi:BPMNDiagram></definitions>'].join('\n') + '\n');
};
test('processes: complete, drawn from the newest file, and on a page', () => {
  const shop = (xml, svg = processes.draw(xml, 'send it'), page = '![How it is sent](send-it.svg)\n') => ({ 'docs/business/send-it.bpmn': xml, 'docs/business/send-it.svg': svg, 'docs/business/a.md': page });
  clean(processes.check, shop(sending()));
  assert.match(processes.draw(sending(), 'x'), /Pack &amp; send/);
  assert.ok(processes.check(repo({ 'docs/a.md': '' })).skipped);
  broken(processes.check, shop(sending(), 'old'), /picture is missing or old/);
  broken(processes.check, shop(sending(), undefined, '`![x](send-it.svg)`'), /no page/);
  const wrong = (change, ...expected) => broken(processes.check, shop(sending(change), ''), ...expected);
  wrong((s) => s.replace(' name="Yes"', ''), /"In stock\?".*"Pack & send" without a word/);
  wrong((s) => s.replace('name="Ask the maker"', ''), /has no name/);
  wrong((s) => s.replace('name="Ask the maker"', 'name="Ask the maker whether there is still something of it on the way to us or not"'), /does not fit/);
  wrong((s) => s.replace(/<bpmn:sequenceFlow id="be".*\n/, '').replace(/<bpmndi:BPMNEdge id="be_di".*\n/, ''), /"Ask the maker" leads nowhere/);
  wrong((s) => s.replace(/<bpmndi:BPMNShape id="b_di".*\n/, ''), /has no place/);
  wrong((s) => s.replaceAll('targetRef="b"', 'targetRef="z"'), /joined to z/, /"Ask the maker" is never reached/);
  wrong((s) => s.replaceAll('userTask', 'choreographyTask'), /cannot be drawn/);
  wrong((s) => s.replaceAll('bpmn:startEvent', 'bpmn:task'), /has no start/, /"Order wanted" is never reached/, /"Order wanted" does not fit/);
  wrong(() => '<definitions/>\n', /has no steps/);
});

test('migrations: name, reason, guard, version, NOT NULL', () => {
  clean(migrations.check, { 'db-migration/common/V001.00__order.sql': sql, 'db-migration/common/V002.00__name.sql': "-- customers have names\nALTER TABLE t_order ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';\n" });
  broken(migrations.check, {
    'db-migration/common/V001.00__order.sql': sql,
    'db-migration/local/V001.00__sample.sql': sql,
    'db-migration/common/order.sql': sql,
    'db-migration/common/V003.00__a.sql': 'CREATE TABLE a (id INT);\n',
    'db-migration/common/V004.00__b.sql': '-- a reason is here\nALTER TABLE t_order\n  ADD COLUMN IF NOT EXISTS b INT NOT NULL;\n',
  }, /local.*same version/, /order\.sql:1 must be named/, /V003.*says why/, /V003.*CREATE TABLE needs/, /V004.*:3 .*NOT NULL/);
});

test('migrations: a merged script is never changed, moved or removed', () => {
  const dir = repo({ 'db-migration/common/V001.00__order.sql': sql, 'db-migration/common/V002.00__more.sql': sql });
  git(dir, 'add', '.'); git(dir, 'commit', '-qm', 'feat: a'); git(dir, 'switch', '-qc', 'work');
  write(dir, { 'db-migration/common/V001.00__order.sql': `${sql}-- more\n` });
  git(dir, 'mv', 'db-migration/common/V002.00__more.sql', 'db-migration/common/V003.00__more.sql');
  git(dir, 'commit', '-qam', 'fix: b');
  assert.deepEqual(migrations.check(dir, { base: 'main' }).problems.map((p) => p.file), ['db-migration/common/V001.00__order.sql', 'db-migration/common/V002.00__more.sql']);
});

test('secrets: keys, files and readable Kubernetes values, without printing them', () => {
  clean(secrets.check, {
    '.env.example': 'DB_PASSWORD=\n', 'a.yaml': 'url: postgres://user:${DB_PASSWORD}@db/x\n',
    's.yaml': 'kind: Secret\nstringData:\n  a: ENC[AES,x]\nsops:\n  v: 1\n',
  });
  const key = `AKIA${'ABCDEFGHIJKLMNOP'}`;
  const contents = {
    '.env': 'A=1', 'prod.p12': 'x', 'a.txt': `one\n${key}\n`, 'b.txt': `-----BEGIN ${'PRIVATE'} KEY-----`, 'c.txt': `ghp_${'a'.repeat(36)}`,
    'd.txt': `postgres://user:${'s3cretvalue'}@db/x`, 's.yaml': 'kind: Secret\ndata:\n  token: YWJj\n',
  };
  broken(secrets.check, contents, /^\.env:1/, /prod\.p12/, /a\.txt:2 .*AWS/, /b\.txt/, /c\.txt/, /d\.txt/, /s\.yaml.*token/);
  assert.ok(!JSON.stringify(secrets.check(repo(contents))).includes(key));
});

const sha = 'a'.repeat(40);
const flow = (steps, extra = 'permissions: {}\n', limit = '    timeout-minutes: 5\n') => `on: push\n${extra}jobs:\n  build:\n${limit}    runs-on: ubuntu-latest\n    steps:\n${steps}`;
test('workflows: a step may go on after a failure only when its result is read', () => {
  const step = (id) => `      - uses: ./local\n        ${id}continue-on-error: true\n        with: { a: b }\n`;
  clean(workflows.check, { '.github/workflows/a.yml': flow(`${step('id: model\n        ')}      - run: echo "$RESULT"\n        env: { RESULT: '\${{ steps.model.outcome }}' }\n`) });
  broken(workflows.check, { '.github/workflows/a.yml': flow(step('id: model\n        ')) }, /nobody sees/);
  // The result of another step does not count
  broken(workflows.check, { '.github/workflows/a.yml': flow(`      - id: other\n        run: a\n${step('')}      - run: echo \${{ steps.other.outcome }}\n`) }, /nobody sees/);
});

test('workflows: pinned, limited, nothing from strangers', () => {
  clean(workflows.check, { '.github/workflows/a.yml': flow(`      - uses: actions/checkout@${sha} # v1\n      - uses: ./local\n      - env:\n          TITLE: \${{ github.event.issue.title }}\n        run: echo "$TITLE"\n`) });
  broken(workflows.check, {
    '.github/workflows/a.yml': flow('      - uses: actions/checkout@v4\n      - run: echo ${{ github.event.issue.title }}\n      - run: npx tool\n      - run: curl -fsSL https://example.com\n      - run: x || true\n', '', ''),
  }, /:6 pin/, /:7 text/, /:8 npx/, /:9 .*curl/, /:10 a failure/, /permissions/, /build needs timeout/);
});

test('workflows: one job saves the Maven cache, and all have the same key', () => {
  const java = (inputs) => `      - uses: actions/setup-java@${sha} # v6\n        with:\n          java-version: 25\n${inputs.map((l) => `          ${l}\n`).join('')}`;
  const path = ['cache-dependency-path: |', '  **/pom.xml', '  a.yml'];
  const saves = java(['cache: maven # saves', ...path]);
  const reads = java(['cache: maven', 'cache-read-only: true', ...path]);
  const a = '.github/workflows/a.yml';
  const b = '.github/workflows/b.yml';
  clean(workflows.check, { [a]: flow(saves + reads), [b]: flow(reads) });
  // A single step, or none; caches of others and a comment do not count
  clean(workflows.check, { [a]: flow(java(['cache: maven'])) });
  clean(workflows.check, { [a]: flow(reads) });
  clean(workflows.check, { [a]: flow(java([]) + java(['cache: gradle']) + java(['# cache: maven'])), [b]: flow(java(['cache: gradle'])) });
  // Two in one workflow, two in two workflows, and every way to write it
  broken(workflows.check, { [a]: flow(saves + saves) }, /a\.yml:11 2 steps save.*a\.yml:18/, /a\.yml:18 2 steps save.*a\.yml:11/);
  broken(workflows.check, { [a]: flow(saves), [b]: flow(reads + saves) }, /a\.yml:11 2 steps save.*b\.yml:19/, /b\.yml:19 2 steps save.*a\.yml:11/);
  broken(workflows.check, { [a]: flow(java(['cache: maven'])), [b]: flow(`      - uses: actions/setup-java@${sha} # v6\n        with: { cache: 'maven', cache-read-only: false }\n`) }, /a\.yml:11 2 steps save/, /b\.yml:9 2 steps save/);
  broken(workflows.check, { [a]: flow(reads + reads) }, /a\.yml:11 no job saves/);
  // The one that saves is right about the key, wherever it stands
  broken(workflows.check, { [a]: flow(java(['cache: maven', 'cache-read-only: true', "cache-dependency-path: '**/pom.xml'"])), [b]: flow(reads + saves) }, /a\.yml:11 another cache-dependency-path than .*b\.yml:19/);
  broken(workflows.check, { [a]: flow(saves + java(['cache: maven', 'cache-read-only: true'])) }, /a\.yml:18 another cache-dependency-path/);
});

test('held updates: a reason, an end and a ticket, and Dependabot knows', () => {
  const hold = { name: 'Lib 2', dependency: 'org.lib:*', versions: '>=2', reason: 'why', ticket: 5, until: { release: { repository: 'o/r', from: '4.0' } } };
  const files = (holds, ignored = "      - dependency-name: 'org.lib:*'\n") => ({ 'agents/held-updates.json': JSON.stringify(holds), '.github/dependabot.yml': ignored });
  clean(held.check, files([]));
  clean(held.check, files([hold, { ...hold, until: { date: '2027-05-01' } }]));
  broken(held.check, files([hold], ''), /not under "ignore"/);
  broken(held.check, files([{ ...hold, ticket: 0, reason: ' ', until: {} }]), /"reason"/, /"ticket"/, /"until"/);
  broken(held.check, files([{ ...hold, until: { release: { repository: 'r', from: 'x', file: 'a' } } }]), /"repository"/, /"file"/);
  broken(held.check, { 'agents/held-updates.json': '[' }, /no JSON/);
});

test('commits: conventional and without extra authors', () => {
  const dir = repo({ a: '1' });
  git(dir, 'add', '.'); git(dir, 'commit', '-qm', 'whatever'); git(dir, 'switch', '-qc', 'work');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'feat(orders): pay an order');
  assert.deepEqual(commits.check(dir, { base: 'main' }).problems, []);
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'Fixed it');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'fix: a', '-m', 'Co-authored-by: X <x@example.com>');
  assert.equal(commits.check(dir, { base: 'main' }).problems.length, 2);
  assert.ok(commits.check(dir).skipped);
});

test('run: 0 clean, 1 broken rule, 2 could not run', () => {
  const run = join(dirname(fileURLToPath(import.meta.url)), 'run.mjs');
  const code = (dir, ...args) => spawnSync(process.execPath, [run, ...args], { cwd: dir, env: { ...process.env, BASE_REF: '' } }).status;
  assert.equal(code(repo({ 'AGENTS.md': '# x\n' })), 0);
  assert.equal(code(repo({ 'a.md': 'x' })), 1);
  assert.equal(code(repo({ 'AGENTS.md': '# x\n' }), '--base', 'no-such-branch'), 2);
  assert.equal(code(repo({ 'AGENTS.md': '# x\n' }), 'no-such-check'), 2);
});

test('in a repository of the whole project the parts are checked too, and a problem names the folder', () => {
  const parts = [{ name: 'shop-devtools', kind: 'devtools', folder: '' }, { name: 'shop-orders', kind: 'business-service', folder: 'services/orders' }];
  const list = (all) => JSON.stringify({ repositories: [{ name: 'shop', kind: 'project', parts: all }] });
  const script = 'services/orders/db-migration/common/V001.00__orders.sql';
  const dir = repo({ 'agents/repositories.json': list(parts), [script]: 'create table orders (id int);\n' });
  git(dir, 'add', '.');
  git(dir, 'commit', '-qm', 'one');
  git(dir, 'switch', '-qc', 'change');
  write(dir, { [script]: 'create table orders (id bigint);\n' });
  git(dir, 'commit', '-qam', 'two');
  const program = fileURLToPath(new URL('run.mjs', import.meta.url));
  const run = () => spawnSync(process.execPath, [program, '--base', 'main', 'migrations'], { cwd: dir, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '' } });
  const found = run();
  assert.equal(found.status, 1, found.stdout + found.stderr);
  assert.ok(found.stdout.includes(`${script}:`), found.stdout);
  write(dir, { 'agents/repositories.json': list(parts.slice(0, 1)) });
  assert.equal(run().status, 0, 'a folder that is no part is not looked at');
});
