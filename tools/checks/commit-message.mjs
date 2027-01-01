// Judges the message of a commit before it is made, with the rules of the check `commits`. No check of run.mjs: the hook
// .githooks/commit-msg starts it with the file in which Git keeps the message.
// Usage: node tools/checks/commit-message.mjs <file>      Exit: 0 fine, 1 refused, 2 could not run
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { problemsOf, TYPES } from './commits.mjs';

const SCISSORS = /^# -+ >8 -+$/;

/**
 * The message as Git will keep it. After an editor Git removes its comment lines and what is below the scissors line.
 * Without an editor (`-m`, `-F`) a line that begins with # stays in the commit, so it stays here too.
 */
export function kept(text, { editor = true } = {}) {
  let lines = text.split(/\r?\n/);
  if (editor) {
    const cut = lines.findIndex((l) => SCISSORS.test(l));
    lines = (cut < 0 ? lines : lines.slice(0, cut)).filter((l) => !l.startsWith('#'));
  }
  return lines.map((l) => l.trimEnd()).join('\n').trim();
}

function main([file]) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    console.error(`The commit message could not be read: ${error.message}`);
    return 2;
  }
  // Git gives its hooks GIT_EDITOR=: when it opens no editor for the message
  const problems = problemsOf(kept(text, { editor: process.env.GIT_EDITOR !== ':' }));
  if (!problems.length) return 0;
  console.error(`The commit was not made. Its message:\n${problems.map((p) => `  ${p}`).join('\n')}\nAllowed types: ${TYPES.join(', ')}`);
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
