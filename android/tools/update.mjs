// Tries on the emulator that a release installs over the one before and keeps its data, and that one with another key does
// not. Builds and signs as release.yml does (tools/ci/sign-app.mjs), with keys made here and thrown away at the end.
// Usage, in android/: node tools/update.mjs     It needs what emulator.mjs needs, and that no emulator of it runs.
import { execFile } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { versionCode } from '../../tools/ci/release.mjs';
import { fingerprints, sign, tool } from '../../tools/ci/sign-app.mjs';
import { call, install, must, SERIAL, sdk, start, stop, waitUntilReady } from './emulator.mjs';
import { madeKey } from './made-key.mjs';

const ANDROID = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP = 'com.volan.app';
const KEPT = `/data/data/${APP}/files/kept.txt`;
const [OLD, NEW] = ['0.9.9', '0.10.0'];

const ask = (...args) => call(sdk('platform-tools', 'adb'), ['-s', SERIAL, ...args], { timeout: 120_000 });
const phone = (...args) => must(`adb ${args.join(' ')}`, ask(...args)).stdout.trim();
function expect(what, right, found) {
  if (!right) throw new Error(`Not so: ${what}. Found: ${found}`);
  console.log(`ok: ${what}`);
}

async function build(version, folder) {
  const windows = process.platform === 'win32';
  await promisify(execFile)(windows ? 'gradlew.bat' : './gradlew',
    ['--console=plain', '-q', 'assembleRelease', `-PappVersionName=${version}`, `-PappVersionCode=${versionCode(version)}`], { cwd: ANDROID, shell: windows });
  const unsigned = join(folder, `unsigned-${version}.apk`);
  copyFileSync(join(ANDROID, 'app', 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk'), unsigned);
  return unsigned;
}

const installed = () => {
  const text = phone('shell', 'dumpsys', 'package', APP);
  return { version: /versionName=(\S+)/.exec(text)?.[1], code: /versionCode=(\d+)/.exec(text)?.[1], first: /firstInstallTime=(.+)/.exec(text)?.[1] };
};
/** Waits for the page: after an update Android opens the app again by itself, and an answer in between names no process. */
async function starts(version) {
  phone('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);
  const inFront = () => ask('shell', 'pidof', APP).status === 0 &&
    phone('shell', 'dumpsys', 'activity', 'activities').split('\n').some((l) => l.includes('topResumedActivity=') && l.includes(` ${APP}/`));
  await waitUntilReady({ ready: inFront, ended: () => null, limitMs: 60_000 }).catch(() => { throw new Error(`${version} was not in front within a minute.`); });
  const crashes = phone('logcat', '-b', 'crash', '-d');
  expect(`${version} starts`, !crashes.includes(APP), crashes);
}

/** One after the other: both builds write to the same folder. */
async function buildBoth(folder) {
  return [await build(OLD, folder), await build(NEW, folder)];
}

async function tryOut(folder, [older, newer]) {
  const key = madeKey(folder, 'right');
  const other = madeKey(folder, 'other');
  const signed = (version, unsigned, env, to) => sign({ unsigned, folder: join(folder, to), version, code: versionCode(version), env });
  const first = signed(OLD, older, key, 'old');
  const second = signed(NEW, newer, key, 'new');
  for (const file of [first, second]) {
    const [found] = fingerprints(tool('apksigner', ['verify', '--print-certs', file]));
    expect(`${file.slice(folder.length + 1)} has the expected fingerprint ${found}`, found === key.ANDROID_CERTIFICATE_SHA256.replaceAll(':', '').toLowerCase(), found);
  }
  let refusal = 'nothing was refused';
  try { signed(NEW, newer, { ...other, ANDROID_CERTIFICATE_SHA256: key.ANDROID_CERTIFICATE_SHA256 }, 'refused'); } catch (error) { refusal = error.message; }
  expect('with another key the script stops', refusal.startsWith('The key does not fit'), refusal);

  // The image lets the computer be root; the release itself lets nobody look into its data
  phone('root');
  phone('wait-for-device');
  phone('install', first);
  const before = installed();
  expect(`${OLD} is installed, number ${before.code}`, before.version === OLD && before.code === String(versionCode(OLD)), JSON.stringify(before));
  await starts(OLD);
  phone('shell', `mkdir -p ${dirname(KEPT)} && echo made-by-${OLD} > ${KEPT}`);

  const foreign = ask('install', '-r', signed(NEW, newer, other, 'foreign'));
  expect('the phone refuses an update with another key', foreign.status !== 0 && /UPDATE_INCOMPATIBLE/.test(foreign.stdout + foreign.stderr), foreign.stdout + foreign.stderr);

  phone('install', '-r', second);
  const after = installed();
  expect(`${NEW} is installed over it, number ${after.code}`, after.version === NEW && after.code === String(versionCode(NEW)) && after.first === before.first, JSON.stringify({ before, after }));
  const kept = phone('shell', 'cat', KEPT);
  expect(`the data is still there: ${kept}`, kept === `made-by-${OLD}`, kept);
  await starts(NEW);
}

const folder = mkdtempSync(join(tmpdir(), 'update-'));
try {
  await install();
  // The phone starts while Gradle builds
  const [phoneStarted, built] = await Promise.allSettled([start(), buildBoth(folder)]);
  try {
    for (const { status, reason } of [phoneStarted, built]) if (status === 'rejected') throw reason;
    await tryOut(folder, built.value);
  } finally {
    if (phoneStarted.status === 'fulfilled') stop();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(folder, { recursive: true, force: true });
}
