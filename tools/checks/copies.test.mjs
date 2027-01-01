// Whether old copies of contracts are found, with small made-up parts.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import * as copies from './copies.mjs';

const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
function repo(contents) {
  const dir = mkdtempSync(join(tmpdir(), 'copies-'));
  made.push(dir);
  for (const [file, text] of Object.entries(contents)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
  return dir;
}

const folders = { docs: '', orders: 'services/orders', web: 'web', android: 'android' };
const parts = { 'agents/repositories.json': JSON.stringify({
  repositories: [{ name: 'shop', kind: 'project', parts: Object.entries(folders).map(([name, folder]) => ({ name, folder })) }] }) };
const ORIGINAL = 'services/orders/api-management/offered/orders-v1/openapi.yaml';
const used = (part, contract = 'orders-v1') => `${part}/api-management/used/${contract}/openapi.yaml`;
const COMMAND = 'node tools/local/repositories.mjs contracts';

test('an old copy is one problem that names the copy, the original and the command', () => {
  const { problems, looked } = copies.check(repo({ ...parts, [ORIGINAL]: 'new\n', [used('web')]: 'old\n', [used('android')]: 'new\n' }));
  assert.deepEqual(problems.map((p) => p.file), [used('web')]);
  assert.ok(problems[0].text.includes(ORIGINAL), problems[0].text);
  assert.ok(problems[0].text.includes(COMMAND), problems[0].text);
  assert.equal(looked, 2);
});

test('two old copies of one contract are two problems', () => {
  const { problems, looked } = copies.check(repo({ ...parts, [ORIGINAL]: 'new\n', [used('web')]: 'old\n', [used('android')]: 'older\n' }));
  assert.deepEqual(problems.map((p) => p.file).sort(), [used('android'), used('web')]);
  assert.equal(looked, 2);
});

test('equal copies are fine, also with other line ends', () => {
  assert.deepEqual(copies.check(repo({ ...parts, [ORIGINAL]: 'a\nb\n', [used('web')]: 'a\nb\n', [used('android')]: 'a\r\nb\r\n' })),
    { problems: [], looked: 2 });
});

test('a copy of a contract that no part offers is not looked at', () => {
  assert.deepEqual(copies.check(repo({ ...parts, [ORIGINAL]: 'a\n', [used('web')]: 'a\n', [used('web', 'weather-v1')]: 'b\n' })),
    { problems: [], looked: 1 });
});

test('without parts, or without a copy of an offered contract, it is skipped with a reason', () => {
  const without = copies.check(repo({ [ORIGINAL]: 'new\n', [used('web')]: 'old\n' }));
  const none = copies.check(repo({ ...parts, [ORIGINAL]: 'a\n', [used('web', 'weather-v1')]: 'b\n' }));
  assert.match(without.skipped, /no parts/);
  assert.match(none.skipped, /no copy/);
});

test('it runs once from the root, because the original and its copy are in different parts', () => {
  assert.equal(copies.IN_PARTS, undefined);
});
