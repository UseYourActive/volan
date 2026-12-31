// Compares what was measured (measure.mjs) with the limits (limits.mjs), and writes it down.
import { NUMBERS } from './limits.mjs';

const KEYS = Object.keys(NUMBERS);
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

/**
 * The four numbers of one load, from the result of Lighthouse. One that Lighthouse could not measure is missing.
 * @typedef {{ scripts?: number, largest?: number, blocking?: number, shift?: number, missed?: string }} Load
 * @returns {Load}
 */
export function numbersOf({ audits }) {
  const value = (audit) => audits[audit]?.numericValue ?? undefined;
  const scripts = audits['network-requests']?.details?.items.filter((r) => r.resourceType === 'Script') ?? [];
  return {
    // A page without any script is not ours. After the way over the sign-in the same script comes from the cache and counts 0
    scripts: scripts.length ? scripts.reduce((sum, r) => sum + r.transferSize, 0) : undefined,
    largest: value('largest-contentful-paint'),
    blocking: value('total-blocking-time'),
    shift: value('cumulative-layout-shift'),
  };
}

/** The middle value of each number. One load that missed the page or a number spoils all: the others may be wrong too. */
export function middle(loads) {
  const missed = loads.find((load) => load.missed);
  if (missed) return { missed: missed.missed };
  return Object.fromEntries(KEYS.map((key) => {
    const values = loads.map((load) => load[key]);
    return [key, values.length && values.every(isNumber) ? values.sort((a, b) => a - b)[Math.floor(values.length / 2)] : undefined];
  }));
}

/**
 * One row for each page with what refuses it and what only warns. A value at its limit is still allowed.
 * @param {Record<string, Load>} measured by the name of the page
 * @param {import('./limits.mjs').Page[]} pages
 */
export function judge(measured, pages) {
  const refusals = [];
  const warnings = [];
  const rows = pages.map((page) => {
    const load = measured[page.name];
    if (!load && page.comesWith) return { page, cells: null, note: `not a page yet, it comes with ${page.comesWith}` };
    if (!load || load.missed) {
      const note = `was not reached: ${load?.missed ?? 'nobody measured it'}`;
      refusals.push(`${page.name} ${note}`);
      return { page, cells: null, note };
    }
    const cells = KEYS.map((key) => {
      const { title, show } = NUMBERS[key];
      const limit = page.limits[key];
      const warns = page.onlyWarns?.includes(key) ?? false;
      if (!isNumber(limit)) throw new Error(`${page.name} has no limit for: ${title}`);
      if (!isNumber(load[key])) {
        refusals.push(`${page.name}: ${title} is missing, Lighthouse did not measure it`);
        return { text: `missing (limit ${show(limit)})`, verdict: 'refused' };
      }
      const above = load[key] > limit;
      if (above) (warns ? warnings : refusals).push(`${page.name}: ${title} is ${show(load[key])}, the limit is ${show(limit)}`);
      return { text: `${show(load[key])} (${warns ? 'warns above' : 'limit'} ${show(limit)})`, verdict: above ? (warns ? 'warned' : 'refused') : 'fine' };
    });
    return { page, cells };
  });
  return { rows, refusals, warnings };
}

const cell = (text) => String(text).replace(/\s+/g, ' ').replace(/[\\|]/g, '\\$&').replace(/</g, '&lt;').trim();

/** The text for the summary of the run. */
export function summary({ rows, refusals, warnings }) {
  const lines = ['## Speed of the pages', '', refusals.length ? '**The pages are refused:**' : 'No page is above a hard limit.', ''];
  if (refusals.length) lines.push(...refusals.map((r) => `- ${cell(r)}`), '');
  if (warnings.length) lines.push('Above a limit that only warns:', '', ...warnings.map((w) => `- ${cell(w)}`), '');
  lines.push(`| Page | ${KEYS.map((key) => NUMBERS[key].title).join(' | ')} |`, `| --- |${' --- |'.repeat(KEYS.length)}`);
  for (const { page, cells, note } of rows) {
    const shown = cells?.map(({ text, verdict }) => (verdict === 'fine' ? text : `**${text}**`)) ?? [note, ...KEYS.slice(1).map(() => '')];
    lines.push(`| ${[page.name, ...shown].map(cell).join(' | ')} |`);
  }
  lines.push('', 'As a phone with slow 4G and an empty cache, the middle of three loads. The limits: `web/tools/speed/limits.mjs`.');
  return `${lines.join('\n')}\n`;
}
