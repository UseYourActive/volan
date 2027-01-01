// Commit messages follow Conventional Commits, because the release notes are made from them, and name only their author.
// The hook .githooks/commit-msg asks the same function before the commit is made (commit-message.mjs).
import { commitMessages } from './lib.mjs';

const ALLOWED = 'feat|fix|docs|refactor|perf|test|build|ci|chore|revert';
export const TYPES = ALLOWED.split('|');
const FORM = new RegExp(`^(${ALLOWED})(\\([a-z0-9-]+\\))?!?: \\S.{0,118}$`);

/** What is wrong with one message that has no empty lines at its start; an empty list when it is fine. */
export function problemsOf(message) {
  const [first] = message.split('\n', 1);
  const problems = [];
  if (!FORM.test(first)) problems.push(`"${first}" is not in the form "feat(orders): what it does"`);
  if (/^co-authored-by:/im.test(message) || /generated (with|by)\b/i.test(message)) problems.push('has a "co-authored-by" or "generated with" line');
  return problems;
}

export function check(root, { base } = {}) {
  if (!base) return { skipped: 'no base branch given (--base origin/main)' };
  const all = commitMessages(root, base);
  return { problems: all.flatMap(({ id, message }) => problemsOf(message).map((text) => ({ file: `commit ${id}`, text }))), looked: all.length };
}
