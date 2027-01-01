// Runs finish.mjs as agent.yml does, with an answer of GitHub made up here: no request leaves the machine.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const FINISH = fileURLToPath(new URL('./finish.mjs', import.meta.url));
const FAKE = `import { appendFileSync, readFileSync } from 'node:fs';
globalThis.fetch = async (url, { method, body }) => {
  appendFileSync('requests.txt', JSON.stringify({ method, path: new URL(url).pathname, body: body && JSON.parse(body) }) + '\\n');
  const list = method === 'GET' && /\\/(issues|comments)$/.test(new URL(url).pathname);
  if (method === 'GET' && new URL(url).pathname.endsWith('/pulls')) return new Response(readFileSync('pulls.json', 'utf8'), { status: 200 });
  return new Response(JSON.stringify(list ? [] : { ahead_by: 1, body: '## Acceptance criteria\\n- [ ] One' }), { status: 200 });
};`;

/**
 * One build of `role`, finished unless `done` is false. `text` is the text of its open pull request, if it has one; `given` is
 * false when the run was not told of it. Returns the exit code, the output, and the pull requests it opened and changed.
 */
function finish({ role, issue = '', checked = true, state = 'passed', changed = true, done = true, summary = 's', criteria, blocked, text, given = true }) {
  const dir = mkdtempSync(join(tmpdir(), 'finish-'));
  try {
    const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.org', ...args], { cwd: dir, encoding: 'utf8' }).trim();
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'x');
    mkdirSync(join(dir, '.run'));
    writeFileSync(join(dir, '.run/check.json'), JSON.stringify({ state, reason: 'No Docker.', tree: checked ? git('rev-parse', 'HEAD^{tree}') : 'older' }));
    writeFileSync(join(dir, 'fake.mjs'), FAKE);
    writeFileSync(join(dir, 'pulls.json'), JSON.stringify(text === undefined ? [] : [{ number: 7, body: text }]));
    const run = spawnSync(process.execPath, ['--import', './fake.mjs', FINISH], {
      cwd: dir,
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH, GH_TOKEN: 'none', GITHUB_REPOSITORY: 'o/r', GITHUB_REPOSITORY_OWNER: 'o', GITHUB_RUN_ID: '1', GITHUB_RUN_ATTEMPT: '1',
        ROLE: role, MODE: 'build', ISSUE: issue, PR: text !== undefined && given ? '7' : '', REASON: issue ? 'start' : 'scheduled', BRANCH: 'work', CHANGED: String(changed),
        PLAN_OUTCOME: 'success', CRITERIA: issue ? '["One"]' : '[]', STARTED: '2026-12-29T09:00:00Z', MODEL_STARTED: '2026-12-29T09:00:10Z',
        RESULT: JSON.stringify({ done, title: 'fix: x', summary, criteria, blocked }),
      },
    });
    const requests = readFileSync(join(dir, 'requests.txt'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
    return {
      code: run.status,
      output: run.stdout + run.stderr,
      opened: requests.filter((r) => r.method === 'POST' && r.path === '/repos/o/r/pulls'),
      patched: requests.filter((r) => r.method === 'PATCH' && r.path === '/repos/o/r/pulls/7'),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const OWN = [{ criterion: 'One focused change with the table', proof: 'node --test' }];

test('the finished work of a daily role gets its pull request, also when it lists criteria of its role', () => {
  const run = finish({ role: 'improver', criteria: OWN });
  assert.equal(run.code, 0, run.output);
  assert.equal(run.opened.length, 1, run.output);
});

test('a builder with a ticket still needs a proof for each criterion of the ticket', () => {
  const run = finish({ role: 'backend-developer', issue: '5', criteria: OWN });
  assert.equal(run.opened.length, 0);
  assert.match(run.output, /proofs are incomplete/);
  assert.equal(run.code, 0, 'the comment on the ticket tells the next run');
  assert.equal(finish({ role: 'backend-developer', issue: '5', criteria: [{ criterion: 'One', proof: 'node --test' }] }).opened.length, 1);
});

test('refused work of a daily role ends red, because no ticket shows the reason; a run without a change does not', () => {
  const run = finish({ role: 'improver', checked: false });
  assert.equal(run.opened.length, 0);
  assert.equal(run.code, 1, run.output);
  assert.match(run.output, /::error::The work of improver got no pull request/);
  assert.equal(finish({ role: 'improver', checked: false, changed: false }).code, 0);
});

const BUILDER = { role: 'backend-developer', issue: '5' };
const proven = (proof) => [{ criterion: 'One', proof }];
const TABLE = (proof) => `<!-- criteria -->\n## Acceptance criteria\n\n| Criterion | Proof |\n| --- | --- |\n| One | ${proof} |\n<!-- /criteria -->`;

test('a new pull request has the summary and the table in their marks, and the rest outside', () => {
  const [{ body }] = finish({ ...BUILDER, summary: 'Old', criteria: proven('a') }).opened;
  const [summary, closes, built, ...table] = body.body.split('\n\n');
  assert.equal(summary, '<!-- summary -->\nOld\n<!-- /summary -->');
  assert.equal(closes, 'Closes #5');
  assert.match(built, /^Built by `backend-developer` \(\[run\]\(.*\)\)\.$/);
  assert.equal(table.join('\n\n'), TABLE('a'));
});

test('a later finished run replaces the summary and the table in one request, and nothing else', () => {
  const text = (summary, proof) => `By hand\n\n<!-- summary -->\n${summary}\n<!-- /summary -->\n\nCloses #5\n\n${TABLE(proof)}\n\nEnd`;
  const run = finish({ ...BUILDER, summary: 'New', criteria: proven('b'), text: text('Old', 'a') });
  assert.deepEqual(run.patched.map((r) => r.body), [{ body: text('New', 'b') }], run.output);
  assert.equal(run.opened.length, 0);
  const empty = finish({ ...BUILDER, summary: ' \n', criteria: proven('b'), text: text('Old', 'a') });
  assert.deepEqual(empty.patched.map((r) => r.body.body), [text('Old', 'b')]);
});

test('a pull request without the marks of the summary keeps its text and gets the new table', () => {
  const run = finish({ ...BUILDER, summary: 'New', criteria: proven('b'), text: `Old\n\nCloses #5\n\n${TABLE('a')}` });
  assert.deepEqual(run.patched.map((r) => r.body.body), [`Old\n\nCloses #5\n\n${TABLE('b')}`]);
});

test('a later finished run without a ticket replaces the summary and adds no table', () => {
  const run = finish({ role: 'improver', summary: 'New', criteria: OWN, text: '<!-- summary -->\nOld\n<!-- /summary -->\n\nBuilt by x' });
  assert.deepEqual(run.patched.map((r) => r.body.body), ['<!-- summary -->\nNew\n<!-- /summary -->\n\nBuilt by x'], run.output);
});

test('the note of a quick check that could not run goes with the next run whose check passed', () => {
  const first = finish({ ...BUILDER, summary: 'Old', state: 'unable', criteria: proven('a') }).opened[0].body.body;
  assert.match(first, /^<!-- summary -->\nOld\n\n\*\*Handed in without a complete quick check[^\n]*No Docker\.[^\n]*\n<!-- \/summary -->\n\nCloses #5/);
  const [later] = finish({ ...BUILDER, summary: 'New', criteria: proven('b'), text: first }).patched;
  assert.match(later.body.body, /^<!-- summary -->\nNew\n<!-- \/summary -->\n\nCloses #5/);
  assert.doesNotMatch(later.body.body, /quick check|No Docker|Old/);
  const [again] = finish({ ...BUILDER, summary: 'New', state: 'unable', criteria: proven('b'), text: later.body.body }).patched;
  assert.match(again.body.body, /^<!-- summary -->\nNew\n\n\*\*Handed in without/);
});

test('unfinished work changes nothing in the text of an open pull request', () => {
  const text = `<!-- summary -->\nOld\n<!-- /summary -->\n\nCloses #5\n\n${TABLE('a')}`;
  const cases = {
    'not done': { done: false }, 'a missing proof': { criteria: [] }, 'a failed check': { state: 'failed' }, 'blocked without a proof': { blocked: { criterion: 'One' } },
  };
  for (const [name, extra] of Object.entries(cases)) {
    // Without a commit, and not told of its pull request, a run reaches openPr() although it is unfinished.
    for (const way of [{}, { changed: false, given: false }]) {
      const run = finish({ ...BUILDER, summary: 'New', criteria: proven('b'), text, ...extra, ...way });
      assert.equal(run.patched.length + run.opened.length, 0, `${name}: ${run.output}`);
    }
  }
});
