// Every relative link in a Markdown file leads to a file or folder that exists.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { files, lineOf, read, withoutCode } from './lib.mjs';

export function check(root) {
  const all = files(root, /\.md$/);
  const problems = [];
  for (const file of all) {
    const text = withoutCode(read(root, file) ?? '');
    for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+)>?[^)]*\)/g)) {
      const target = m[1].split('#')[0];
      // {main}/... is filled in by the script that publishes the text
      if (!target || /^[a-z][a-z+.-]*:|^\{\w+\}/i.test(target)) continue;
      const path = target.startsWith('/') ? join(root, target) : join(root, dirname(file), decodeURIComponent(target));
      if (!existsSync(path)) problems.push({ file, line: lineOf(text, m.index), text: `links to ${target}, which does not exist` });
    }
  }
  return { problems, looked: all.length };
}
