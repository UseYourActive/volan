import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { check } from './platforms.mjs';

const entry = (os, architecture, variant) => ({ digest: 'sha256:0', platform: { os, architecture, ...(variant && { variant }) } });
const index = (...manifests) => JSON.stringify({ schemaVersion: 2, mediaType: 'application/vnd.oci.image.index.v1+json', manifests });
const x64 = entry('linux', 'amd64');
const arm = entry('linux', 'arm64');
const proof = entry('unknown', 'unknown');
const single = JSON.stringify({ schemaVersion: 2, mediaType: 'application/vnd.oci.image.manifest.v1+json', config: {}, layers: [] });

test('an index with both platforms is accepted', () => {
  assert.deepEqual(check(index(x64, arm)), ['linux/amd64', 'linux/arm64']);
});

test('the variant v8 of ARM is the same platform', () => {
  assert.deepEqual(check(index(x64, entry('linux', 'arm64', 'v8'))), ['linux/amd64', 'linux/arm64']);
});

test('the list of parts and the proof of origin are no platforms', () => {
  assert.deepEqual(check(index(x64, arm, proof, proof)), ['linux/amd64', 'linux/arm64']);
  assert.throws(() => check(index(x64, proof)), /Missing: linux\/arm64\. Found: linux\/amd64$/);
});

test('the missing platform is named', () => {
  assert.throws(() => check(index(x64)), /Missing: linux\/arm64\./);
  assert.throws(() => check(index(arm)), /Missing: linux\/amd64\./);
  assert.throws(() => check(index(x64, entry('linux', 'arm', 'v7'))), /Missing: linux\/arm64\./);
  assert.throws(() => check(index()), /Missing: linux\/amd64, linux\/arm64\. Found: none/);
});

test('a single manifest, or no manifest, is refused', () => {
  assert.throws(() => check(single), /single manifest without an index.*linux\/arm64/);
  assert.throws(() => check(''), /did not answer with a manifest/);
  assert.throws(() => check('null'), /single manifest/);
});

test('the pipeline sees it by how the script ends', () => {
  const run = (input) => spawnSync(process.execPath, [fileURLToPath(new URL('./platforms.mjs', import.meta.url))], { input, encoding: 'utf8' });
  assert.equal(run(index(x64, arm, proof)).status, 0);
  for (const wrong of [index(x64, proof), single, '']) {
    const { status, stderr } = run(wrong);
    assert.equal(status, 1);
    assert.match(stderr, /^::error::/);
  }
  assert.match(run(index(x64)).stderr, /linux\/arm64/);
});
