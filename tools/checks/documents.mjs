// Decisions, quality targets and debt records are complete: a gap in one of them is a decision nobody took.
import { files, lineOf, read, withoutCode } from './lib.mjs';

const KINDS = {
  decisions: { status: /^(proposed|accepted|replaced by \d{4})$/, needs: ['## Problem', '## What matters', '## Decision', '## Rejected', '## Price', '## Look again when'] },
  quality: { status: /^(proposed|accepted|replaced by \d{4})$/, needs: ['## Scenario', '## How it is measured'] },
  debt: { status: /^(open|paid)$/, needs: ['## Symptom', '## Cause', '## Who decides', '## Look again on', '## How we notice that it gets worse', '## What happens if we do nothing', '## Paid when'] },
};

/** Also looked at in every part, when the repository holds the whole project. */
export const IN_PARTS = true;

export function check(root) {
  const all = files(root, /^docs\/(decisions|quality|debt)\/(?!README\.md$)[^/]+\.md$/);
  if (!all.length) return { skipped: 'no decisions, quality targets or debt records yet' };
  const problems = [];
  const numbers = new Map();
  for (const file of all) {
    const [, folder, name] = file.split('/');
    const text = read(root, file) ?? '';
    const say = (t, line = 1) => problems.push({ file, line, text: t });
    const number = /^(\d{4})-[a-z0-9-]+\.md$/.exec(name)?.[1];
    if (!number) say('must be named like 0001-short-name.md');
    else if (numbers.has(folder + number)) say(`has the same number as ${numbers.get(folder + number)}`);
    else numbers.set(folder + number, name);
    const kind = KINDS[folder];
    const status = /^status: *(.+)$/m.exec(text)?.[1].trim() ?? '';
    if (!kind.status.test(status)) say(`has the status "${status}", which is none of the allowed ones`);
    if (!/^date: *\d{4}-\d{2}-\d{2}$/m.test(text)) say('needs a line "date: YYYY-MM-DD"');
    const plain = withoutCode(text);
    for (const heading of kind.needs) {
      const at = plain.search(new RegExp(`^${heading} *$`, 'm'));
      if (at < 0) { say(`has no part "${heading}"`); continue; }
      const body = plain.slice(at + heading.length).split(/^## /m)[0].trim();
      if (!body && !text.slice(at).split('\n').slice(1).join('\n').split(/^## /m)[0].trim()) say(`"${heading}" is empty`, lineOf(plain, at));
    }
    const gap = /\b(tbd|to be decided)\b|<[a-z][^>\n]*[ .…][^>\n]*>/i.exec(plain);
    if (gap) say(`still has a gap: ${gap[0]}`, lineOf(plain, gap.index));
  }
  return { problems, looked: all.length };
}
