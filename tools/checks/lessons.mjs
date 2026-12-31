// Every lesson has a date, a heading of its own, a rule and at most five lines, so that it is really read.
import { files, lineOf, read } from './lib.mjs';

const PLACE = /^docs\/(blueprint\/)?lessons\/[a-z-]+\/[a-z0-9-]+\.md$/;

export function check(root) {
  const all = files(root, /^docs\/(blueprint\/)?lessons\/(?!README\.md$).+\.md$/);
  if (!all.length) return { skipped: 'no lessons yet' };
  const problems = [];
  const seen = new Map();
  for (const file of all) {
    const text = read(root, file) ?? '';
    const say = (t, line = 1) => problems.push({ file, line, text: t });
    if (!PLACE.test(file)) say('belongs in docs/lessons/<group>/<short-name>.md');
    const match = /^---\ndate: \d{4}-\d{2}-\d{2}\n---\n# (.+)\n\n([\s\S]+)$/.exec(text);
    if (!match) { say('needs a date between two lines of ---, then "# What went wrong", an empty line and the text'); continue; }
    const [, title, body] = match;
    if (!/^\*\*Rule:\*\* \S/m.test(body)) say('needs a line that starts with **Rule:**');
    if (body.split('\n').filter((l) => l.trim()).length > 5) say('has more than five lines of text', lineOf(text, text.indexOf(body)));
    const key = title.toLowerCase();
    if (seen.has(key)) say(`has the same heading as ${seen.get(key)}`);
    seen.set(key, file);
  }
  return { problems, looked: all.length };
}
