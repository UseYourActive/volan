// Commit messages follow Conventional Commits, because the release notes are made from them, and name only their author.
import { commitMessages } from './lib.mjs';

const FORM = /^(feat|fix|docs|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9-]+\))?!?: \S.{0,118}$/;

export function check(root, { base } = {}) {
  if (!base) return { skipped: 'no base branch given (--base origin/main)' };
  const all = commitMessages(root, base);
  const problems = [];
  for (const { id, message } of all) {
    const [first] = message.split('\n', 1);
    const say = (text) => problems.push({ file: `commit ${id}`, text });
    if (!FORM.test(first)) say(`"${first}" is not in the form "feat(orders): what it does"`);
    if (/^co-authored-by:/im.test(message) || /generated (with|by)\b/i.test(message)) say('has a "co-authored-by" or "generated with" line');
  }
  return { problems, looked: all.length };
}
