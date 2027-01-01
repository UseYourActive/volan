// Judges what the design detector measured on the open pages (e2e/design.ts) with the verdicts of rules.mjs.
// Usage: node tools/design/report.mjs [folder with the measurements] [file for the report]
// Exit: 0 nothing refuses the pages, 1 something does, or not every page was measured
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { EXCEPTIONS, RULES } from './rules.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const WIDTHS = ['desktop', 'phone'];
const SCHEMES = ['light', 'dark'];

/**
 * One state of a page, as it was measured.
 * @typedef {{ name: string, path: string, signedIn: boolean, width: string, scheme: string,
 *   silenced: string[], findings: { antipattern: string, name: string, snippet?: string, selector?: string }[] }} View
 */

/** What is wrong with the list of exceptions itself. */
export function exceptionProblems(exceptions, guide, rules = RULES) {
  return exceptions.flatMap((e, i) => {
    const say = (text) => `exception ${i + 1} ${text}`;
    const problems = ['rule', 'page', 'place', 'design', 'reason'].filter((key) => !e[key]?.trim()).map((key) => say(`has no ${key}`));
    if (e.rule && !Object.hasOwn(rules, e.rule)) problems.push(say(`names ${e.rule}, which is no rule of the detector`));
    if (e.design && !guide.includes(`**${e.design}**`)) problems.push(say(`names ${e.design}, which is no rule of docs/design.md`));
    return problems;
  });
}

/** The addresses of the application, in the order in which the router tries them. */
export const routesOf = (source) => [...source.matchAll(/\bpath: '([^']*)'(?![^}]*\bredirectTo\b)/g)].map((m) => m[1]);

/** The pages that every feature names in its own file, then the common ones: the first that fits an address counts, and "**" fits all. */
export function routeSources(folder) {
  const features = join(folder, 'src/app/features');
  const files = readdirSync(features).map((name) => join(features, name, `${name}.routes.ts`)).filter((file) => existsSync(file));
  return [...files, join(folder, 'src/app/app.routes.ts')].map((file) => readFileSync(file, 'utf8')).join('\n');
}

/** A page without a picture is a page nobody measured. */
export function notMeasured(views, routes) {
  const patterns = routes.map((route) => [route, new RegExp(`^${route === '**' ? '.*' : route.replace(/:\w+/g, '[^/]+')}$`)]);
  const seen = new Set(views.filter((v) => v.signedIn).map((v) => {
    const path = v.path.replace(/^\/app\//, '');
    return `${patterns.find(([, pattern]) => pattern.test(path))?.[0]} ${v.width} ${v.scheme}`;
  }));
  return routes.flatMap((route) => {
    const missing = WIDTHS.flatMap((w) => SCHEMES.map((s) => `${w} ${s}`)).filter((how) => !seen.has(`${route} ${how}`));
    return missing.length ? [`${route} was not measured (${missing.join(', ')}): take its picture in e2e/pictures.spec.ts`] : [];
  });
}

/** An element that tells the detector to look away is an exception without a page, a rule of the guide or a reason. */
export function lookedAway(views) {
  const where = new Map();
  for (const v of views) for (const element of v.silenced) where.set(element, [...(where.get(element) ?? []), `${v.name} (${v.width}, ${v.scheme})`]);
  return [...where].map(([element, pages]) => `${element} hides itself from the detector on ${pages.join(', ')}: remove that, an exception stands only in tools/design/rules.mjs`);
}

/** One row per rule and place, with all the views that show it. A rule nobody judged yet is a hint. */
export function judge(views, exceptions = EXCEPTIONS, rules = RULES) {
  const rows = new Map();
  const used = new Set();
  for (const view of views) {
    for (const { antipattern: rule, name, selector: place = '', snippet = '' } of view.findings) {
      const allowed = exceptions.find((e) => e.rule === rule && e.page === view.name && e.place === place);
      if (allowed) used.add(allowed);
      const [verdict, reason] = allowed ? ['allowed', `${allowed.design}: ${allowed.reason}`] : (rules[rule] ?? ['hint', 'A new rule: judge it in tools/design/rules.mjs']);
      const key = JSON.stringify([rule, place, verdict, reason]);
      const row = rows.get(key) ?? { rule, name, place, verdict, reason, example: snippet, where: [] };
      row.where.push(`${view.name} (${view.width}, ${view.scheme})`);
      rows.set(key, row);
    }
  }
  const all = [...rows.values()];
  const of = (verdict) => all.filter((r) => r.verdict === verdict);
  return { block: of('block'), hint: of('hint'), allowed: of('allowed'), off: of('off'), unused: exceptions.filter((e) => !used.has(e)) };
}

/** Everything that refuses the pages, one sentence each. */
export function refusals(judged, incomplete = []) {
  return [
    ...judged.block.map((r) => `${r.rule} blocks: ${r.example} at "${r.place}" on ${r.where.join(', ')}. ${r.reason}`),
    ...judged.unused.map((e) => `the exception for ${e.rule} on ${e.page} at "${e.place}" is not needed any more: remove it`),
    ...incomplete,
  ];
}

const cell = (text) => String(text).replace(/\s+/g, ' ').replace(/[\\|]/g, '\\$&').replace(/</g, '&lt;').trim();
const table = (rows) => ['| Rule | Place | Found | Pages | Why |', '| --- | --- | --- | --- | --- |',
  ...rows.map((r) => `| \`${r.rule}\` | ${cell(r.place)} | ${cell(r.example)} | ${cell(r.where.join(', '))} | ${cell(r.reason)} |`), ''];

/** The text for the summary of the job. */
export function summary(views, judged, refused) {
  const lines = ['## Design detector', '', `${views.length} views of the pages measured. ${refused.length ? '**The pages are refused:**' : 'Nothing refuses them.'}`, ''];
  if (refused.length) lines.push(...refused.map((r) => `- ${cell(r)}`), '');
  if (judged.hint.length) lines.push('### Hints', '', ...table(judged.hint));
  if (judged.allowed.length) lines.push('### Allowed by an exception', '', ...table(judged.allowed));
  if (judged.off.length) lines.push(`Rules that are off found something in ${judged.off.reduce((n, r) => n + r.where.length, 0)} places: ${[...new Set(judged.off.map((r) => `\`${r.rule}\``))].join(', ')}.`, '');
  lines.push('The verdict and the reason of every rule: `web/tools/design/rules.mjs`.');
  return `${lines.join('\n')}\n`;
}

/** @returns {View[]} */
function viewsIn(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(folder, f), 'utf8')));
}

function main([folder = join(root, 'test-results/browser/design'), file = join(root, 'test-results/pictures/design.md')]) {
  const read = (path) => readFileSync(join(root, path), 'utf8');
  const views = viewsIn(folder);
  const judged = judge(views);
  const refused = refusals(judged, [...exceptionProblems(EXCEPTIONS, read('docs/design.md')), ...lookedAway(views), ...notMeasured(views, routesOf(routeSources(root)))]);
  const text = summary(views, judged, refused);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  for (const r of judged.hint) console.log(`hint  ${r.rule}: ${r.example} at "${r.place}" on ${r.where.join(', ')}`);
  for (const r of refused) console.error(`FAIL  ${r}`);
  console.log(`${views.length} views measured, ${refused.length} reasons to refuse them, ${judged.hint.length} hints. Report: ${file}`);
  return refused.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
