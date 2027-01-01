// Pure helpers for the acceptance criteria of a ticket: read them, compare the proofs of a builder and the
// verdicts of a reviewer with them, show them as a table, and tick them after the merge. Also the marked places of the
// summary and of that table in the text of a pull request.

const HEADING = /^#{1,6}\s*acceptance criteria\s*$/i;
const BOX = /^(\s*[-*]\s+\[)([ xX])(\]\s+)(.*)$/;

/** The lines of the "Acceptance criteria" section, with their index in the whole text. */
function section(body) {
  const lines = (body ?? '').split(/\r?\n/);
  const start = lines.findIndex((line) => HEADING.test(line.trim()));
  if (start < 0) return { lines, from: 0, to: 0 };
  let end = lines.findIndex((line, i) => i > start && /^#{1,6}\s/.test(line.trim()));
  if (end < 0) end = lines.length;
  return { lines, from: start + 1, to: end };
}

/** Compared by text: case, spaces, Markdown emphasis, a final full stop and the invisible sign of inert() do not count. */
export const normalize = (text) => String(text ?? '')
  .replace(/[*_`\u200b]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .replace(/[.;]$/, '')
  .toLowerCase();

/** The criteria of a ticket, in order: the checkbox lines under its "Acceptance criteria" heading. */
export function criteriaOf(body) {
  const { lines, from, to } = section(body);
  return lines.slice(from, to).map((line) => line.match(BOX)?.[4].trim()).filter(Boolean);
}

/** True when the ticket's criteria are no longer those it had when the run began. */
export const criteriaChanged = (before, after) => before.length !== after.length
  || before.some((text, i) => normalize(text) !== normalize(after[i]));

const byText = (items) => new Map(items.map((item) => [normalize(item.criterion), item]));

/**
 * Compares the proofs of a builder with the ticket. A criterion is proven when an entry with its text has a
 * non-empty proof. Entries whose text is not a criterion of the ticket are listed as unknown: a builder may
 * not reword the criteria. In a ticket without criteria there is nothing to reword.
 */
export function checkProofs(criteria, proofs = []) {
  const given = byText((proofs ?? []).filter((p) => String(p.proof ?? '').trim()));
  const wanted = new Set(criteria.map(normalize));
  const missing = criteria.filter((c) => !given.has(normalize(c)));
  const unknown = (criteria.length ? proofs ?? [] : []).map((p) => p.criterion).filter((c) => !wanted.has(normalize(c)));
  return { complete: missing.length === 0 && unknown.length === 0, missing, unknown };
}

/** The reviewer's verdicts: every criterion must be confirmed, otherwise the review cannot approve. */
export function checkVerdicts(criteria, verdicts = []) {
  const given = byText(verdicts ?? []);
  const rejected = [];
  const missing = [];
  for (const c of criteria) {
    const verdict = given.get(normalize(c));
    if (!verdict) missing.push(c);
    else if (verdict.verdict !== 'confirmed') rejected.push(c);
  }
  return { confirmed: missing.length === 0 && rejected.length === 0, missing, rejected };
}

const cell = (text) => String(text ?? '').replace(/\r?\n/g, ' ').replace(/[\\|]/g, '\\$&').trim();

/** The Markdown table of criteria and proofs, in the order of the ticket. */
export function proofTable(criteria, proofs = []) {
  const given = byText(proofs ?? []);
  const rows = criteria.map((c) => `| ${cell(c)} | ${cell(given.get(normalize(c))?.proof) || '**missing**'} |`);
  return ['| Criterion | Proof |', '| --- | --- |', ...rows].join('\n');
}

/** The Markdown table of a reviewer's verdicts, in the order of the ticket. */
export function verdictTable(criteria, verdicts = []) {
  const given = byText(verdicts ?? []);
  const rows = criteria.map((c) => {
    const v = given.get(normalize(c));
    return `| ${cell(c)} | ${v ? cell(v.verdict) : '**missing**'} | ${cell(v?.how)} |`;
  });
  return ['| Criterion | Verdict | How it was checked |', '| --- | --- | --- |', ...rows].join('\n');
}

/** What a builder is told when its proofs are incomplete. */
export function proofReport({ missing, unknown }) {
  const parts = ['**Not finished: proofs are incomplete.**'];
  if (missing.length) parts.push('Criteria without a proof:', ...missing.map((c) => `- ${c}`));
  if (unknown.length) {
    parts.push('Entries that are not criteria of the ticket (copy the criteria word for word; they may not be changed):',
      ...unknown.map((c) => `- ${c}`));
  }
  return parts.join('\n');
}

/** The ticket text with every box of the acceptance criteria ticked; nothing else changes. */
export function tickCriteria(body) {
  if (body == null) return body;
  const { lines, from, to } = section(body);
  const newline = body.includes('\r\n') ? '\r\n' : '\n';
  return lines.map((line, i) => (i >= from && i < to ? line.replace(BOX, '$1x$3$4') : line)).join(newline);
}

/**
 * Decides whether a build run that says `done: true` is finished: the criteria of the ticket must be those it
 * had when the run began, and each must have a proof. `report` tells the builder what is missing. A run without a
 * ticket (`ticket: false`, the daily and weekly roles) has no criteria to compare with, whatever it lists.
 */
export function judgeBuild({ result, before, after, ticket = true }) {
  if (!result?.done) return { finished: false, report: null };
  if (!ticket) return { finished: true, report: null };
  if (before && criteriaChanged(before, after)) {
    return {
      finished: false,
      report: '**Not finished: the acceptance criteria of the ticket changed during the run.** '
        + 'Builders may not change them; the next run proves the criteria as they are now.',
    };
  }
  const check = checkProofs(after, result.criteria);
  return check.complete ? { finished: true, report: null } : { finished: false, report: proofReport(check) };
}

/** A review approves only when the reviewer approves and, if it has to, confirmed every criterion. */
export function judgeReview({ result, criteria, required }) {
  if (!result?.approve || !required) return { approve: Boolean(result?.approve), report: null };
  const check = checkVerdicts(criteria, result.criteria);
  if (check.confirmed) return { approve: true, report: null };
  const lines = ['**The approval does not count: not every criterion was confirmed.**'];
  if (check.missing.length) lines.push('Without a verdict:', ...check.missing.map((c) => `- ${c}`));
  if (check.rejected.length) lines.push('Rejected:', ...check.rejected.map((c) => `- ${c}`));
  return { approve: false, report: lines.join('\n') };
}

/** A mark written inside a summary or a proof gets an invisible sign, so that it is never taken for the real one. */
const unmarked = (text) => text.replace(/<!-- (?=\/?(?:summary|criteria) -->)/g, '<!--\u200b ');
const marked = (name, text) => `<!-- ${name} -->\n${unmarked(text)}\n<!-- /${name} -->`;

/** The text with a new content in the marked place `name`, or null without that place. Real marks start a line. */
function replaced(body, name, text) {
  const place = new RegExp(`^<!-- ${name} -->$[^]*?^<!-- /${name} -->`, 'm');
  return place.test(body) ? body.replace(place, () => marked(name, text)) : null;
}

/** The PR text with the table of criteria and proofs in its marked place; added at the end the first time. */
export function withTable(body, table) {
  const text = body ?? '';
  const content = `## Acceptance criteria\n\n${table}`;
  return replaced(text, 'criteria', content) ?? [text, marked('criteria', content)].filter(Boolean).join('\n\n');
}

/** The marked place for the summary of a new PR, with the note of the quick check if there is one. */
export const summaryPlace = (summary, note) => marked('summary', summaryText(summary, note));
const summaryText = (summary, note) => [summary?.trim(), note].filter(Boolean).join('\n\n');

/** The PR text with a new summary and note. An empty summary, or a PR without the marks, leaves the text as it is. */
export function withSummary(body, summary, note) {
  const text = body ?? '';
  return summary?.trim() ? replaced(text, 'summary', summaryText(summary, note)) ?? text : text;
}
