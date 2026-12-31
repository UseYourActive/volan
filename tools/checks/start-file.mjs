// The start file is read in every session, so it stays one page and has no gaps left from the installation.
import { files, read } from './lib.mjs';

export const MAX_LINES = 100;

export function check(root) {
  const text = read(root, 'AGENTS.md');
  if (text === null) return { problems: [{ file: 'AGENTS.md', text: 'is missing: every repository has a start file' }], looked: 0 };
  const problems = [];
  const lines = text.trimEnd().split('\n').length;
  if (lines > MAX_LINES) problems.push({ file: 'AGENTS.md', line: MAX_LINES, text: `has ${lines} lines, at most ${MAX_LINES}: move details to docs/ and link them` });
  const all = files(root, /\.(md|ya?ml|json)$/);
  for (const file of all) {
    const gap = /__[A-Z]+(?:_[A-Z]+)*__/.exec(read(root, file) ?? '');
    if (gap) problems.push({ file, text: `${gap[0]} was not filled in` });
  }
  return { problems, looked: all.length };
}
