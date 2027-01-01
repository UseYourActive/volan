// The hook commit-msg, with real commits in a temporary repository, and that it judges like the check `commits`.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { check, TYPES } from './commits.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function folder() {
  const dir = mkdtempSync(join(tmpdir(), 'commit-message-'));
  made.push(dir);
  return dir;
}
/** Only commit-msg: the other hook, pre-commit, needs the checks of the repository in which the commit is made. */
function copyHook(dir) {
  for (const path of ['.githooks/commit-msg', 'tools/checks']) cpSync(join(root, path), join(dir, path), { recursive: true });
}

/** A repository with one commit. `hooks` is the value of core.hooksPath; without it the repository gets its own copy. */
function repo(hooks) {
  const dir = folder();
  const env = { ...process.env, LC_ALL: 'C' };
  delete env.GIT_EDITOR;
  const run = (args, more = {}) => {
    const { status, stdout, stderr } = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args],
      { cwd: dir, encoding: 'utf8', env: { ...env, ...more } });
    return { status, output: stdout + stderr };
  };
  const git = (...args) => {
    const { status, output } = run(args);
    assert.equal(status, 0, output);
    return output.trim();
  };
  git('init', '-q', '-b', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'feat: start');
  if (!hooks) copyHook(dir);
  git('config', 'core.hooksPath', hooks ?? '.githooks');
  return {
    dir, run, git,
    commit: (...args) => run(['commit', '--allow-empty', ...args]),
    name: () => git('log', '-1', '--format=%s'),
    count: () => Number(git('rev-list', '--count', 'HEAD')),
  };
}

test('a wrong type is refused, no commit is made, and the message helps', () => {
  const { commit, count } = repo();
  const { status, output } = commit('-m', 'style(api-gateway): x');
  assert.notEqual(status, 0);
  assert.equal(count(), 1);
  assert.match(output, /"style\(api-gateway\): x"/);
  assert.equal(TYPES.length, 10);
  assert.ok(output.includes(`Allowed types: ${TYPES.join(', ')}`), output);
});

test('a right name is accepted, and --amend turns a wrong one into a right one', () => {
  const { commit, git, name, count } = repo();
  assert.equal(commit('-m', 'chore(api-gateway): x').status, 0);
  assert.equal(count(), 2);
  git('commit', '--allow-empty', '--no-verify', '-qm', 'style(api-gateway): y');
  assert.notEqual(commit('--amend', '-m', 'style: z').status, 0);
  assert.equal(name(), 'style(api-gateway): y');
  assert.equal(commit('--amend', '-m', 'chore(api-gateway): y').status, 0);
  assert.equal(name(), 'chore(api-gateway): y');
  assert.equal(count(), 3);
});

test('a second author is refused', () => {
  const { commit, count } = repo();
  const { status, output } = commit('-m', 'fix: a', '-m', 'Co-authored-by: X <x@example.com>');
  assert.notEqual(status, 0);
  assert.match(output, /co-authored-by/);
  assert.equal(count(), 1);
});

test('a merge is accepted, without a conflict and after a solved one', () => {
  const { dir, run, git, name } = repo();
  const change = (file, text) => {
    writeFileSync(join(dir, file), text);
    git('add', file);
    git('commit', '-qm', `feat: ${file} is ${text}`);
  };
  git('switch', '-qc', 'work');
  change('a', 'mine');
  git('switch', '-q', 'main');
  change('b', 'theirs');
  git('switch', '-q', 'work');
  git('merge', '-q', '--no-edit', 'main');
  assert.equal(name(), "Merge branch 'main' into work");
  git('switch', '-q', 'main');
  change('a', 'theirs');
  git('switch', '-q', 'work');
  assert.notEqual(run(['merge', 'main']).status, 0, 'there is a conflict');
  writeFileSync(join(dir, 'a'), 'both');
  git('add', 'a');
  git('commit', '-q', '--no-edit');
  assert.equal(name(), "Merge branch 'main' into work");
  assert.equal(git('log', '-1', '--format=%p').split(' ').length, 2);
});

test('comment lines of Git around a message from an editor do not count', () => {
  const { dir, git, run, name, count } = repo();
  const outside = folder();
  const editor = join(outside, 'editor.sh');
  const write = (text) => {
    writeFileSync(editor, `#!/bin/sh\ncat "$1" > '${join(outside, 'template')}'\ncat - '${join(outside, 'template')}' > "$1" <<'END'\n${text}\nEND\n`);
    chmodSync(editor, 0o755);
  };
  writeFileSync(join(dir, 'a'), 'generated with a tool\n');
  git('add', 'a');
  write('# style: a comment above\n\nfeat: a page\n\nWhy it is there.\n# a comment below');
  // -v puts the change below the scissors line, and its words are not part of the message
  assert.equal(run(['commit', '-v'], { GIT_EDITOR: editor }).status, 0);
  assert.equal(git('log', '-1', '--format=%B'), 'feat: a page\n\nWhy it is there.');
  write('# feat: a comment above\nstyle: a page');
  assert.notEqual(run(['commit', '--allow-empty'], { GIT_EDITOR: editor }).status, 0);
  assert.equal(name(), 'feat: a page');
  assert.equal(count(), 2);
});

test('started from another copy by an absolute path, in a repository without tools/', () => {
  const other = folder();
  copyHook(other);
  const { dir, commit, count } = repo(join(other, '.githooks'));
  assert.ok(!existsSync(join(dir, 'tools')));
  const { status, output } = commit('-m', 'style: x');
  assert.notEqual(status, 0);
  assert.match(output, /"style: x"/);
  assert.equal(commit('-m', 'chore: x').status, 0);
  assert.equal(count(), 2);
});

test('the hook and the check give the same answer', () => {
  const messages = {
    'feat: a page': true, 'feat(orders)!: pay an order': true, '\n\nfix: empty lines above': true, 'docs: a  ': true,
    'fix: a\n\n#448 is a line that begins with a number sign': true, [`fix: ${'a'.repeat(119)}`]: true,
    [`fix: ${'a'.repeat(120)}`]: false, 'wip: a': false, 'style(web): a': false, 'Fixed it': false, 'feat:no space': false, 'feat(Web): a': false,
    '# a comment\nfeat: a page': false, 'fix: a\n\nco-authored-by: X <x@example.com>': false, 'fix: a\n\n# Generated with a tool': false,
  };
  for (const type of TYPES) messages[`${type}: a`] = true;
  for (const [message, fine] of Object.entries(messages)) {
    const { dir, commit, git } = repo();
    const hook = commit('-m', message).status === 0;
    if (!hook) git('commit', '--allow-empty', '--no-verify', '-qm', message);
    const found = check(dir, { base: 'HEAD~1' });
    assert.equal(found.looked, 1);
    assert.deepEqual({ hook, check: !found.problems.length }, { hook: fine, check: fine }, message);
  }
});

test('0 fine, 1 refused, 2 could not run', () => {
  const dir = folder();
  const file = join(dir, 'message');
  const code = (...args) => spawnSync(process.execPath, [join(root, 'tools/checks/commit-message.mjs'), ...args]).status;
  writeFileSync(file, 'feat: a\n');
  assert.equal(code(file), 0);
  writeFileSync(file, 'wip: a\n');
  assert.equal(code(file), 1);
  assert.equal(code(join(dir, 'none')), 2);
  assert.equal(code(), 2);
});

test('the allowed types stand in one file, the hook can be started, and run.mjs does not take its script for a check', () => {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  assert.equal(git('grep', '--untracked', '-lF', TYPES.slice(0, 3).join('|'), '--', 'tools', '.githooks'), 'tools/checks/commits.mjs');
  assert.match(git('ls-files', '-s', '.githooks/commit-msg'), /^100755 /);
  const { stderr } = spawnSync(process.execPath, [join(root, 'tools/checks/run.mjs'), 'no-such-check'], { cwd: root, encoding: 'utf8' });
  assert.match(stderr, /commits/);
  assert.doesNotMatch(stderr, /commit-message/);
});
