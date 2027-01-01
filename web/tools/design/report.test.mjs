import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { exceptionProblems, judge, lookedAway, notMeasured, refusals, routeSources, routesOf, summary } from './report.mjs';
import { EXCEPTIONS, RULES } from './rules.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const GUIDE = read('docs/design.md');
const finding = (antipattern, selector = 'main > p') => ({ antipattern, name: antipattern, snippet: '1.6:1 | pale', selector });
const view = (findings = [], more = {}) => ({ name: 'cars', path: '/app/cars', signedIn: true, width: 'phone', scheme: 'light', silenced: [], findings, ...more });
const EXCEPTION = { rule: 'line-length', page: 'cars', place: 'main > p', design: 'D3.3', reason: 'A number of a car cannot be broken' };

test('every rule of the installed detector has a verdict with a reason, and no other rule has one', () => {
  const cli = join(root, 'node_modules/impeccable/cli/bin/cli.js');
  const env = { ...process.env, IMPECCABLE_OFFLINE: '1', IMPECCABLE_NO_TELEMETRY: '1' };
  const known = JSON.parse(execFileSync(process.execPath, [cli, 'detect', '--list-rules', '--json'], { encoding: 'utf8', env })).map((r) => r.id);
  assert.deepEqual(Object.keys(RULES).sort(), known.sort());
  for (const [rule, [verdict, reason]] of Object.entries(RULES)) {
    assert.ok(['block', 'hint', 'off'].includes(verdict), rule);
    assert.ok(reason.length > 20, `${rule} has no reason`);
  }
});

test('too little contrast, too small text, cards in cards and too long lines refuse the pages, nothing else does', () => {
  const judged = judge([view(Object.keys(RULES).map((rule) => finding(rule)))], []);
  assert.deepEqual(judged.block.map((r) => r.rule).sort(), ['line-length', 'low-contrast', 'nested-cards', 'tiny-text', 'undersized-ui-text']);
  assert.equal(refusals(judged).length, 5);
});

test('one fault on many pages is one line that names all of them', () => {
  const judged = judge([view([finding('low-contrast')]), view([finding('low-contrast')], { scheme: 'dark' })], []);
  assert.match(refusals(judged).join('\n'), /^low-contrast blocks: .* at "main > p" on cars \(phone, light\), cars \(phone, dark\)\./);
  assert.equal(refusals(judged).length, 1);
});

test('a rule nobody judged is a hint', () => {
  const { block, hint } = judge([view([finding('brand-new')])], []);
  assert.deepEqual([block.length, hint.map((r) => r.rule)], [0, ['brand-new']]);
});

test('an exception allows only its rule, on its page, at its place', () => {
  const found = [view([finding('line-length')])];
  assert.deepEqual(refusals(judge(found, [EXCEPTION])), []);
  for (const other of [{ rule: 'tiny-text' }, { page: 'car' }, { place: 'main' }]) {
    const refused = refusals(judge(found, [{ ...EXCEPTION, ...other }]));
    assert.equal(refused.length, 2, 'the fault itself, and the exception that nothing needs');
    assert.match(refused[1], /is not needed any more/);
  }
});

test('an exception names the rule, the page, the place and a rule of the design guide, with its reason', () => {
  assert.deepEqual(exceptionProblems(EXCEPTIONS, GUIDE), []);
  assert.deepEqual(exceptionProblems([EXCEPTION], GUIDE), []);
  for (const key of Object.keys(EXCEPTION)) assert.deepEqual(exceptionProblems([{ ...EXCEPTION, [key]: ' ' }], GUIDE).slice(0, 1), [`exception 1 has no ${key}`]);
  assert.match(exceptionProblems([{ ...EXCEPTION, design: 'D3.99' }], GUIDE)[0], /no rule of docs\/design\.md/);
  assert.match(exceptionProblems([{ ...EXCEPTION, rule: 'long-lines' }], GUIDE)[0], /no rule of the detector/);
});

test('an element that hides itself from the detector refuses the pages, once for all pages that show it', () => {
  assert.deepEqual(lookedAway([view()]), []);
  const element = '<p data-impeccable-ignore="">';
  const refused = lookedAway([view([], { silenced: [element] }), view([], { silenced: [element], scheme: 'dark' })]);
  assert.equal(refused.length, 1);
  assert.match(refused[0], /^<p data-impeccable-ignore=""> hides itself from the detector on cars \(phone, light\), cars \(phone, dark\): remove that/);
});

test('a page that was not measured at both widths, in light and in dark, refuses the pages', () => {
  const routes = ['cars', 'cars/new', 'cars/:carId', '**'];
  const everywhere = (path) => ['desktop', 'phone'].flatMap((width) => ['light', 'dark'].map((scheme) => view([], { path, width, scheme })));
  const all = ['/app/cars', '/app/cars/new', '/app/cars/7', '/app/nothing-here'].flatMap(everywhere);
  assert.deepEqual(notMeasured(all, routes), []);
  assert.match(notMeasured(all.filter((v) => v.path !== '/app/cars/7'), routes)[0], /^cars\/:carId was not measured \(desktop light, desktop dark, phone light, phone dark\)/);
  assert.match(notMeasured(all.filter((v) => v.path !== '/app/cars/new' || v.scheme === 'light'), routes)[0], /^cars\/new was not measured \(desktop dark, phone dark\)/);
  assert.equal(notMeasured(all.map((v) => ({ ...v, signedIn: false })), routes).length, 4, 'signed out, every address shows the welcome page');
});

test('the routes are read from the application, without those that only lead on', () => {
  const routes = routesOf(routeSources(fileURLToPath(new URL('../../', import.meta.url))));
  assert.ok(routes.includes('cars') && routes.includes('cars/:carId/papers/:paperId') && routes.includes('**'), routes.join(' '));
  assert.ok(routes.includes(''), 'the start page is a page of its own');
  assert.deepEqual(routesOf("{ path: '', pathMatch: 'full', redirectTo: 'cars' }, { path: 'cars', title: 'Cars' }"), ['cars']);
});

test('no address of a feature is counted as another page', () => {
  const routes = routesOf(routeSources(fileURLToPath(new URL('../../', import.meta.url))));
  const fits = (route) => new RegExp(`^${route === '**' ? '.*' : route.replace(/:\w+/g, '[^/]+')}$`);
  for (const route of routes.filter((r) => r !== '**')) assert.equal(routes.find((r) => fits(r).test(route.replace(/:\w+/g, '7'))), route);
  assert.equal(routes.at(-1), '**');
});

test('the summary shows hints, only counts rules that are off, and no finding can break its table', () => {
  const views = [view([finding('bounce-easing'), finding('straggler')])];
  const text = summary(views, judge(views, []), []);
  assert.match(text, /1 views of the pages measured\. Nothing refuses them\./);
  assert.match(text, /\| `bounce-easing` \| main > p \| 1\.6:1 \\\| pale \| cars \(phone, light\) \|/);
  assert.match(text, /off found something in 1 places: `straggler`/);
});

test('without any measurement the report refuses the pages', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'design-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const env = { ...process.env, GITHUB_STEP_SUMMARY: '' };
  const run = () => spawnSync(process.execPath, [join(root, 'tools/design/report.mjs'), folder, join(folder, 'design.md')], { env, encoding: 'utf8' });
  assert.equal(run().status, 1);
  assert.match(run().stderr, /cars was not measured/);
  writeFileSync(join(folder, 'broken.json'), '{');
  assert.equal(run().status, 1);
});
