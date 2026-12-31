// tools/ci/sign-app.mjs with the real tools of Android, which are there where the app is built. The steps around it, with
// played tools, are in tools/ci/sign-app.test.mjs.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fingerprints, tool } from '../../tools/ci/sign-app.mjs';
import { madeKey } from './made-key.mjs';

const SCRIPT = fileURLToPath(new URL('../../tools/ci/sign-app.mjs', import.meta.url));
let folder;
let unsigned;
let key;
let other;

before(() => {
  folder = mkdtempSync(join(tmpdir(), 'sign-'));
  // The smallest app there is: a manifest and nothing else
  const manifest = join(folder, 'AndroidManifest.xml');
  writeFileSync(manifest, '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="org.example.app"><application android:hasCode="false"/></manifest>');
  unsigned = join(folder, 'unsigned.apk');
  const platforms = join(process.env.ANDROID_HOME, 'platforms');
  const platform = readdirSync(platforms).find((p) => existsSync(join(platforms, p, 'android.jar')));
  tool('aapt2', ['link', '--manifest', manifest, '-I', join(platforms, platform, 'android.jar'),
    '--min-sdk-version', '31', '--target-sdk-version', '34', '--version-name', '1.2.3', '--version-code', '1002003', '-o', unsigned]);
  key = madeKey(folder, 'right');
  other = madeKey(folder, 'other');
});
after(() => rmSync(folder, { recursive: true, force: true }));

/** Runs the script as the workflow does, with a folder for temporary files of its own, which has to be empty at the end. */
function signing(name, env) {
  const temporary = join(folder, `${name}-tmp`);
  mkdirSync(temporary);
  const to = join(folder, name);
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, 'sign', unsigned, to],
    { encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '', VERSION: '1.2.3', VERSION_CODE: '1002003', TMPDIR: temporary, TMP: temporary, TEMP: temporary, ...env } });
  const output = stdout + stderr;
  // Tools of Java leave an empty folder with numbers for the next one; what counts is the key and what was made with it
  assert.deepEqual(readdirSync(temporary).filter((f) => f.startsWith('signing-')), [], 'the file of the key is deleted');
  for (const secret of [env.ANDROID_KEYSTORE, env.ANDROID_KEYSTORE_PASSWORD]) assert.ok(!output.includes(secret), 'nothing of the key is in the output');
  return { status, output, to };
}

test('the signed app has the expected fingerprint, and its checksum fits', () => {
  const { status, output, to } = signing('good', key);
  assert.equal(status, 0, output);
  assert.deepEqual(readdirSync(to).sort(), ['volan-1.2.3.apk', 'volan-1.2.3.apk.sha256']);
  const app = join(to, 'volan-1.2.3.apk');
  assert.deepEqual(fingerprints(tool('apksigner', ['verify', '--print-certs', app])), [key.ANDROID_CERTIFICATE_SHA256.replaceAll(':', '').toLowerCase()]);
  assert.equal(readFileSync(`${app}.sha256`, 'utf8'), `${createHash('sha256').update(readFileSync(app)).digest('hex')}  volan-1.2.3.apk\n`);
});

test('another key stops the script, and no signed app is left', () => {
  const { status, output, to } = signing('foreign', { ...other, ANDROID_CERTIFICATE_SHA256: key.ANDROID_CERTIFICATE_SHA256 });
  assert.equal(status, 1);
  assert.match(output, /The key does not fit ANDROID_CERTIFICATE_SHA256/);
  assert.ok(!existsSync(to));
});

test('a wrong password and a damaged key stop it too, without a word about them', () => {
  for (const [name, env] of [['password', { ANDROID_KEYSTORE_PASSWORD: 'wrong-password' }], ['damaged', { ANDROID_KEYSTORE: key.ANDROID_KEYSTORE.slice(0, 400) }]]) {
    const { status, output, to } = signing(name, { ...key, ...env });
    assert.equal(status, 1);
    assert.match(output, /apksigner sign failed/);
    assert.ok(!existsSync(to));
  }
});
