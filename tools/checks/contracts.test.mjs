import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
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
