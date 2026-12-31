import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { missingApp, release } from './release.mjs';
import { attach, fingerprints, sign, withoutKey } from './sign-app.mjs';

const folder = mkdtempSync(join(tmpdir(), 'signing-test-'));
after(() => rmSync(folder, { recursive: true, force: true }));
const FINGERPRINT = 'ab'.repeat(32);
const key = { ANDROID_KEYSTORE: Buffer.from('the key').toString('base64'), ANDROID_KEYSTORE_PASSWORD: 'the password', ANDROID_CERTIFICATE_SHA256: FINGERPRINT.toUpperCase().match(/../g).join(':') };

/** Plays the tools of Android. `said` keeps what they were asked, `keystore` where the key was. */
function played({ digest = FINGERPRINT, fails, version = '1.2.3' } = {}) {
  const it = { said: [], keystore: null };
  it.run = (name, args, secret) => {
    it.said.push([name, ...args].join(' '));
    if (name === 'aapt2') return `package: name='org.example.app' versionCode='1002003' versionName='${version}' platformBuildVersionName='17'`;
    if (args[0] === 'sign') {
      it.keystore = args[args.indexOf('--ks') + 1];
      it.secret = secret;
      it.content = readFileSync(it.keystore, 'utf8');
      it.mode = statSync(it.keystore).mode & 0o777;
      if (fails) throw new Error('apksigner sign failed: played');
      writeFileSync(args[args.indexOf('--out') + 1], 'signed');
    }
    return args[0] === 'verify' ? `V3 Signer: certificate SHA-256 digest: ${digest}\nV3 Signer: certificate SHA-1 digest: 12\n` : '';
  };
  return it;
}
const input = (name, more) => ({ unsigned: 'unsigned.apk', folder: join(folder, name), version: '1.2.3', code: '1002003', env: key, ...more });

/** Plays GitHub with one release, or none. */
function github(assets = null) {
  const it = { assets, uploads: [] };
  it.run = (args) => {
    if (args[1] === 'create') { it.assets = []; return ''; }
    if (args[1] === 'upload') { it.uploads.push(args); return ''; }
    if (!it.assets) throw Object.assign(new Error('gh'), { stderr: 'gh: Not Found (HTTP 404)' });
    return JSON.stringify({ assets: it.assets.map((name) => ({ name })) });
  };
  return it;
}

test('without the key the release exists, nothing is attached, and the sentence names the ticket', () => {
  const gh = github();
  const about = { changelog: '# Changelog\n\n## [1.2.3] - 2026-12-31\n\n- First\n', repository: 'o/r', commit: 'abc', run: gh.run };
  assert.equal(release(about), 'Released v1.2.3');
  assert.deepEqual(missingApp(about), { version: '1.2.3', code: 1002003 });
  const tools = played();
  // GitHub hands over an empty text for a secret that is not there
  assert.equal(sign(input('none', { env: { ANDROID_KEYSTORE: '', ANDROID_KEYSTORE_PASSWORD: '', ANDROID_CERTIFICATE_SHA256: '' }, run: tools.run })), null);
  assert.deepEqual(gh.assets, []);
  assert.deepEqual(gh.uploads, []);
  assert.deepEqual(tools.said, []);
  assert.ok(!existsSync(join(folder, 'none')));
  assert.match(withoutKey('1.2.3'), /v1\.2\.3 has no app.*#87/);
});

test('a part of the key, or a fingerprint that is none, is an error and not a release without an app', () => {
  const { run } = played();
  assert.throws(() => sign(input('part', { env: { ...key, ANDROID_CERTIFICATE_SHA256: '' }, run })), /missing: ANDROID_CERTIFICATE_SHA256$/);
  assert.throws(() => sign(input('part', { env: { ...key, ANDROID_KEYSTORE_PASSWORD: '' }, run })), /missing: ANDROID_KEYSTORE_PASSWORD$/);
  assert.throws(() => sign(input('part', { env: { ...key, ANDROID_CERTIFICATE_SHA256: 'abcd' }, run })), /64 hexadecimal/);
});

test('the app is aligned, signed and checked; only the signing sees the password, and no command names it', () => {
  const tools = played();
  const signed = sign(input('good', { run: tools.run }));
  assert.equal(signed, join(folder, 'good', 'volan-1.2.3.apk'));
  assert.deepEqual(tools.said.map((s) => s.split(' ').slice(0, 2).join(' ')), ['aapt2 dump', 'zipalign -P', 'apksigner sign', 'zipalign -c', 'apksigner verify']);
  assert.equal(tools.content, 'the key');
  if (process.platform !== 'win32') assert.equal(tools.mode, 0o600);
  assert.deepEqual(tools.secret, { ANDROID_KEYSTORE_PASSWORD: 'the password' });
  assert.ok(!tools.said.join('\n').includes('the password'));
  assert.match(readFileSync(`${signed}.sha256`, 'utf8'), /^[0-9a-f]{64} {2}volan-1\.2\.3\.apk\n$/);
  assert.ok(!existsSync(dirname(tools.keystore)), 'the file of the key is deleted');
});

test('after a failure neither the key nor an app is left', () => {
  for (const [name, how, why] of [['foreign', { digest: 'cd'.repeat(32) }, /does not fit/], ['broken', { fails: true }, /played/]]) {
    const tools = played(how);
    assert.throws(() => sign(input(name, { run: tools.run })), why);
    assert.ok(!existsSync(dirname(tools.keystore)));
    assert.ok(!existsSync(join(folder, name)));
  }
});

test('an app of another version is not signed', () => {
  const tools = played({ version: '1.2.2' });
  assert.throws(() => sign(input('older', { run: tools.run })), /says it is 1\.2\.2/);
  assert.equal(tools.keystore, null);
  assert.throws(() => sign(input('strange', { version: '../1.2.3', run: tools.run })), /not a version/);
});

test('every certificate counts, each once', () => {
  const line = (digest) => `Signer #1 certificate SHA-256 digest: ${digest}\n`;
  assert.deepEqual(fingerprints(line(FINGERPRINT) + line(FINGERPRINT) + line('cd'.repeat(32))), [FINGERPRINT, 'cd'.repeat(32)]);
  assert.deepEqual(fingerprints('DOES NOT VERIFY'), []);
});

test('the checksum is attached first and the app last, and an app is never replaced', () => {
  const at = { folder: 'signed', version: '1.2.3', repository: 'o/r' };
  const gh = github(['volan-1.2.3.apk.sha256']); // left by a run that broke off
  assert.equal(attach({ ...at, run: gh.run }), 'Attached volan-1.2.3.apk to v1.2.3');
  assert.deepEqual(gh.uploads.map((u) => [u[2], u[3], u.includes('--clobber')]),
    [['v1.2.3', join('signed', 'volan-1.2.3.apk.sha256'), true], ['v1.2.3', join('signed', 'volan-1.2.3.apk'), false]]);
  const full = github(['volan-1.2.3.apk', 'volan-1.2.3.apk.sha256']);
  assert.throws(() => attach({ ...at, run: full.run }), /already has an app/);
  assert.deepEqual(full.uploads, []);
});

test('the job that builds sees no key, and the job with the key runs only the script for signing', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  const jobs = Object.fromEntries(workflow.slice(workflow.search(/^jobs:/m)).split(/^ {2}(?=[\w-]+:\s*$)/m).slice(1).map((text) => [text.slice(0, text.indexOf(':')), text]));
  assert.deepEqual(Object.keys(jobs), ['release', 'build-app', 'sign-app']);
  assert.doesNotMatch(jobs['build-app'], /secrets|environment|github\.token|\bvars\./);
  assert.match(jobs['build-app'], /gradlew/);

  const signing = jobs['sign-app'];
  assert.match(signing, /^ {4}environment: release\b/m);
  assert.doesNotMatch(signing, /gradle/i);
  assert.match(signing, /^ {10}sparse-checkout: \/tools\/ci\/sign-app\.mjs$/m);
  assert.deepEqual([...signing.matchAll(/^ +(?:- )?run: (.*)$/gm)].map((m) => m[1]),
    ['node tools/ci/sign-app.mjs sign unsigned/app-release-unsigned.apk signed', 'node tools/ci/sign-app.mjs attach signed']);
  // Without a key the later steps are left out, and only the step that signs sees it
  const steps = signing.split(/^ {6}- /m);
  assert.equal(steps.filter((s) => s.includes('secrets.')).length, 1);
  for (const later of steps.slice(steps.findIndex((s) => s.includes('secrets.')) + 1)) assert.match(later, /if: steps\.sign\.outputs\.signed/);
  // The script brings no other code of the repository along
  const script = readFileSync(new URL('./sign-app.mjs', import.meta.url), 'utf8');
  for (const [, from] of script.matchAll(/^import .* from '([^']+)';$/gm)) assert.match(from, /^node:/);
});
