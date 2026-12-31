import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { alone, application, home, list, promote, read, services, set } from './app.mjs';
import { foreign, run, written } from './check.mjs';
import { bech32, encrypt, IMAGE, newKey, publicKeyOf, secret } from './secret.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const commit = 'a'.repeat(40);
const image = (c = commit) => `ghcr.io/somebody/shop-orders:${c}@sha256:${'b'.repeat(64)}`;
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
function copy() {
  const top = mkdtempSync(join(tmpdir(), 'gitops-'));
  made.push(top);
  const dir = join(top, 'gitops');
  // In a repository of the whole project the services stand next to this folder
  for (const e of ['test', 'prod']) mkdirSync(join(top, 'services/orders/assembly-kubernetes/overlays', e), { recursive: true });
  for (const path of ['apps', 'bootstrap', 'secrets', 'monitoring', 'sign-in']) cpSync(join(root, path), join(dir, path), { recursive: true });
  // What this project runs by now is not part of any test
  for (const e of ['local', 'test', 'prod']) for (const s of services(dir, e)) rmSync(join(dir, 'apps', e, `${s}.yaml`));
  return dir;
}

test('Argo CD can use this repository', () => assert.deepEqual(run(root), []));

test('settings and image come from the same commit', () => {
  const base = { base: 'https://github.com/Somebody/', project: 'shop', environment: 'test', service: 'orders', commit };
  const text = application({ ...base, images: { app: image() } });
  assert.match(text, /repoURL: https:\/\/github\.com\/Somebody\/shop-orders\n {4}targetRevision: a{40}/);
  assert.match(text, /namespace: shop-test /);
  assert.deepEqual(read(text), { service: 'orders', commit, images: { app: image() } });
  assert.throws(() => application({ ...base, images: { app: image('c'.repeat(40)) } }), /not made from the commit/);
  assert.throws(() => application({ ...base, images: { app: `x:${commit}` } }), /digest/);
  assert.throws(() => application({ ...base, commit: 'main' }), /40 characters/);
  assert.throws(() => application({ ...base, service: 'secrets' }), /no name of a service/);
  assert.throws(() => application({ ...base, environment: 'production' }), /environment/);
});

test('production gets exactly what runs in test, and nothing that does not', () => {
  const dir = copy();
  assert.throws(() => promote(dir, 'orders'), /nobody has tried it/);
  set(dir, 'test', 'orders', commit, { app: image() });
  promote(dir, 'orders');
  assert.deepEqual(read(readFileSync(join(dir, 'apps/prod/orders.yaml'), 'utf8')), read(readFileSync(join(dir, 'apps/test/orders.yaml'), 'utf8')));
  assert.match(list(dir), /\| orders \| aaaaaaa \| aaaaaaa \|/);
  assert.deepEqual(run(dir), []);
  rmSync(join(dir, 'apps/test/orders.yaml'));
  assert.match(run(dir).join(), /does not run in test/);
});

test('in a repository of the whole project a service is a folder, and a missing one is found', () => {
  const dir = copy();
  alone(dir); // the same start, wherever this test runs
  for (const f of ['bootstrap/root-test.yaml', 'bootstrap/root-prod.yaml', 'bootstrap/root-local.yaml']) {
    writeFileSync(join(dir, f), readFileSync(join(dir, f), 'utf8').replace(/(repoURL: \S+)-gitops/, '$1').replace(/^( {4}path: )/m, '$1gitops/'));
  }
  const { project, together } = home(dir);
  assert.ok(together);
  const text = set(dir, 'test', 'orders', commit, { app: image() });
  assert.match(text, new RegExp(`repoURL: \\S+/${project}\n[\\s\\S]*path: services/orders/assembly-kubernetes/overlays/test\n`));
  assert.match(set(dir, 'test', 'web', commit, { app: image() }), /path: web\/assembly-kubernetes/);
  assert.match(run(dir).join(), /takes web\/assembly-kubernetes\/overlays\/test, which does not exist/);
  assert.doesNotMatch(run(dir).join(), /takes services/);
  alone(dir);
  assert.equal(home(dir).together, false);
  assert.match(set(dir, 'test', 'orders', commit, { app: image() }), /repoURL: \S+-orders\n[\s\S]*path: assembly-kubernetes/);
});

test('a version changed by hand is found', () => {
  const dir = copy();
  const text = set(dir, 'test', 'orders', commit, { app: image() });
  assert.equal(written(dir, 'test', 'orders'), null);
  writeFileSync(join(dir, 'apps/test/orders.yaml'), text.replace(/targetRevision: a+/, `targetRevision: ${'c'.repeat(40)}`));
  assert.match(written(dir, 'test', 'orders'), /not made from the commit/);
  writeFileSync(join(dir, 'apps/test/orders.yaml'), text.replace('prune: true', 'prune: false'));
  assert.match(written(dir, 'test', 'orders'), /differs/);
});

test('a file copied from another environment is found', () => {
  assert.match(foreign('prod', 'path: secrets/test'), /names test/);
  assert.match(foreign('prod', 'namespace: shop-test '), /names test/);
  assert.equal(foreign('prod', 'path: secrets/prod\nnamespace: shop-prod'), null);
});

test('a secret that can be read is refused', () => {
  const dir = copy();
  writeFileSync(join(dir, 'secrets/test/db.yaml'), secret('shop-test', 'db', { password: 'x' }));
  assert.match(run(dir).join(), /not encrypted/);
});

test('a sign-in that cannot be built is found', () => {
  const dir = copy();
  rmSync(join(dir, 'sign-in/base/realm-volan.json'));
  assert.match(run(dir).join(), /sign-in\/overlays\/local: cannot be built/);
});

test('keys are written the way age does it', () => {
  // Test vectors of BIP 173
  assert.equal(bech32('a', Buffer.alloc(0)), 'a12uel5l');
  const { publicKey, privateKey } = newKey();
  assert.match(publicKey, /^age1[a-z0-9]{58}$/);
  assert.match(privateKey, /^AGE-SECRET-KEY-1[A-Z0-9]{58}$/);
});

test('the public key belongs to its environment', () => {
  const text = 'creation_rules:\n  - path_regex: ^secrets/test/\n    encrypted_regex: ^(data|stringData)$\n    age: age1abc\n';
  assert.equal(publicKeyOf(text, 'test'), 'age1abc');
  assert.equal(publicKeyOf(text, 'prod'), undefined);
});

const docker = (() => { try { execFileSync('docker', ['info'], { stdio: 'ignore' }); return true; } catch { return false; } })();
test('what is encrypted here opens only with the key', { skip: !docker && 'needs Docker' }, () => {
  const { publicKey, privateKey } = newKey();
  const closed = encrypt(secret('shop-test', 'db', { password: 'very: "secret"' }), publicKey);
  assert.match(closed, /password: ENC\[/);
  assert.match(closed, /name: db/);
  const open = (key) => execFileSync('docker', ['run', '--rm', '--interactive', '--env', `SOPS_AGE_KEY=${key}`, IMAGE, '--decrypt', '--input-type', 'yaml', '--output-type', 'yaml', '/dev/stdin'], { input: closed, encoding: 'utf8', stdio: 'pipe' });
  assert.match(open(privateKey), /very: "secret"/);
  assert.throws(() => open(newKey().privateKey));
});
