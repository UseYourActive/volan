// Every requirement has a number of its own and names a test that exists.
import { files, lineOf, read } from './lib.mjs';

/** Also looked at in every part, when the repository holds the whole project. */
export const IN_PARTS = true;

export function check(root) {
  const file = 'docs/requirements.md';
  const text = read(root, file) ?? '';
  const rows = [...text.matchAll(/^\| *([A-Z]{2,5}-\d{3}) *\|.*\|([^|]*)\|\s*$/gm)];
  if (!rows.length) return { skipped: 'no requirements yet' };
  const tests = new Map();
  for (const test of files(root, /Test\.(java|kt)$|\.(test|spec)\.[mc]?[jt]s$/)) tests.set(test.split('/').at(-1).split('.')[0], read(root, test) ?? '');
  const problems = [];
  const seen = new Set();
  for (const row of rows) {
    const [, id, cell] = row;
    const say = (t) => problems.push({ file, line: lineOf(text, row.index), text: `${id} ${t}` });
    if (seen.has(id)) say('is there twice');
    seen.add(id);
    const named = [...cell.matchAll(/`([\w-]+)(?:\.(\w+))?`/g)];
    if (!named.length) say('names no test');
    for (const [, name, method] of named) {
      if (!tests.has(name)) say(`names the test ${name}, which does not exist`);
      else if (method && !new RegExp(`\\b${method}\\b`).test(tests.get(name))) say(`names ${name}.${method}, which does not exist`);
    }
  }
  return { problems, looked: rows.length };
}
