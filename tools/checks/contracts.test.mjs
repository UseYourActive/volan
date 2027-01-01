import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { check } from './contracts.mjs';

const dir = mkdtempSync(join(tmpdir(), 'contracts-'));
after(() => rmSync(dir, { recursive: true, force: true }));
const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.org', ...args], { cwd: dir, stdio: 'pipe' });
const file = join(dir, 'api-management/offered/orders-v1/openapi.yaml');
const contract = (properties) => `openapi: 3.0.3
info: { title: Orders, version: 1.0.0 }
paths:
  /orders:
    get:
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                required: [id]
                properties: { ${properties} }
`;

test('contracts: a new field is fine, a removed one breaks clients', () => {
  git('init', '-q', '-b', 'main');
  assert.ok(check(dir, { base: 'main' }).skipped);
  mkdirSync(join(dir, 'api-management/offered/orders-v1'), { recursive: true });
  writeFileSync(file, contract('id: { type: string }'));
  assert.ok(check(dir, {}).skipped);
  git('add', '.');
  git('commit', '-qm', 'contract');
  git('switch', '-qc', 'work');
  writeFileSync(file, contract('id: { type: string }, note: { type: string }'));
  git('commit', '-qam', 'new field');
  assert.deepEqual(check(dir, { base: 'main' }), { problems: [], looked: 1 });
  writeFileSync(file, contract('note: { type: string }'));
  git('commit', '-qam', 'removed field');
  const { problems } = check(dir, { base: 'main' });
  assert.ok(problems.length >= 1 && problems.every((p) => /breaks clients: GET \/orders/.test(p.text)), JSON.stringify(problems));
  git('rm', '-q', 'api-management/offered/orders-v1/openapi.yaml');
  git('commit', '-qm', 'gone');
  writeFileSync(join(dir, 'x'), '');
  mkdirSync(join(dir, 'api-management/offered/orders-v2'), { recursive: true });
  writeFileSync(file.replace('v1', 'v2'), contract('id: { type: string }'));
  assert.match(check(dir, { base: 'main' }).problems[0].text, /was removed/);
});

/** A repository whose branch takes a path out of a contract. */
function broken() {
  const root = mkdtempSync(join(tmpdir(), 'contracts-'));
  after(() => rmSync(root, { recursive: true, force: true }));
  const run = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.org', ...args], { cwd: root, stdio: 'pipe' });
  const yaml = join(root, 'api-management/offered/o-v1/openapi.yaml');
  mkdirSync(join(root, 'api-management/offered/o-v1'), { recursive: true });
  writeFileSync(yaml, contract('id: { type: string }'));
  run('init', '-q', '-b', 'main');
  run('add', '.');
  run('commit', '-qm', 'contract');
  run('switch', '-qc', 'work');
  writeFileSync(yaml, 'openapi: 3.0.3\ninfo: { title: Orders, version: 1.0.0 }\npaths: {}\n');
  run('commit', '-qam', 'path removed');
  return { root, run };
}
const FOUND = JSON.stringify([{ operation: 'GET', path: '/orders', text: 'api removed' }]);

test('run.mjs says that oasdiff could not start and ends with 2', () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('run.mjs', import.meta.url)), '--base', 'main', 'contracts'],
    { cwd: broken().root, encoding: 'utf8', env: { ...process.env, DOCKER_HOST: 'unix:///nonexistent/docker.sock' } });
  assert.equal(run.status, 2, run.stdout);
  assert.match(run.stderr, /^BROKEN contracts could not run: oasdiff: .*nonexistent\/docker\.sock/);
});

test('oasdiff that does not run to its end is never a pass', () => {
  const { root } = broken();
  const ends = (run, reason) => assert.throws(() => check(root, {
    base: 'main',
    start: (args) => ({ status: 0, signal: null, stdout: '', stderr: '', ...(args[0] === 'run' ? run : {}) }),
  }), reason);
  ends({ status: 1 }, /^Error: oasdiff: exit 1$/);
  ends({ status: 1, stdout: '[]' }, /^Error: oasdiff: exit 1$/);
  ends({ status: 0, stdout: FOUND }, /^Error: oasdiff: exit 0$/);
  ends({ status: 0 }, /^Error: oasdiff: exit 0$/);
  ends({ status: 1, stdout: 'null' }, /^Error: oasdiff: exit 1$/);
  ends({ status: 102, stderr: 'failed to load the file\n' }, /^Error: oasdiff: failed to load the file$/);
  ends({ status: 102, stdout: FOUND }, /^Error: oasdiff: exit 102$/);
  ends({ status: null, signal: 'SIGKILL', stdout: null, stderr: null }, /SIGKILL/);
});

test('the image of oasdiff is fetched with patience, and a finding starts oasdiff once', () => {
  const calls = [];
  const pauses = [];
  const start = ([name]) => {
    calls.push(name);
    if (name === 'run') return { status: 1, stdout: FOUND };
    return calls.filter((c) => c === 'pull').length === 2 ? { status: 0 } : { status: 1, stderr: 'unexpected status: 502 Bad Gateway' };
  };
  const { problems } = check(broken().root, { base: 'main', start, time: { now: () => 0, pause: (s) => pauses.push(s) } });
  assert.deepEqual(problems.map((p) => p.text), ['breaks clients: GET /orders api removed']);
  assert.deepEqual(calls, ['image', 'pull', 'pull', 'run']);
  assert.deepEqual(pauses, [5]);
});

test('without a changed contract nobody asks for the image', () => {
  const { root, run } = broken();
  const start = () => assert.fail('docker was started');
  run('switch', '-q', 'main');
  assert.deepEqual(check(root, { base: 'main', start }), { problems: [], looked: 0 });
  run('switch', '-qc', 'removal');
  run('rm', '-q', 'api-management/offered/o-v1/openapi.yaml');
  run('commit', '-qm', 'gone');
  mkdirSync(join(root, 'api-management/offered/o-v2'), { recursive: true });
  writeFileSync(join(root, 'api-management/offered/o-v2/openapi.yaml'), contract('id: { type: string }'));
  assert.match(check(root, { base: 'main', start }).problems[0].text, /was removed/);
});
