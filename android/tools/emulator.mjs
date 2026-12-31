// One emulator for the few tests that Robolectric cannot replace, the same here and in the pipeline (build-android.yml).
// Its files are in build/emulator, so the emulators of Android Studio are left alone. What it is stands in emulator.json.
// Usage, in android/: node tools/emulator.mjs [run | install | start | check | test | crash | stop]
//   run (or nothing)  everything: install, start, check, the tests, and stop, also after a failure
//   install           the emulator and its image, when they are missing
//   start             ends when the phone is ready, or after "startMinutes" with a sentence about it; the last
//                     question may take 20 seconds longer
//   check             prints that the image has no services of Google, and fails when it has
//   test [--offline]  the tests in src/androidTest, with the shrunk build; with --offline Gradle downloads nothing and
//                     names the library that is missing in its cache. Meanwhile a played Volan runs on this computer
//                     (played-volan.mjs), and the phone reaches it under the addresses of the laptop
//   crash             prints from the log of the phone why the app fell over
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { collect } from '../../tools/ci/test-report.mjs';
import { play, PORTS } from './played-volan.mjs';

const ANDROID = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FOLDER = join(ANDROID, 'build', 'emulator');
/** The log of the phone, and what the emulator itself says. */
export const PHONE_LOG = join(FOLDER, 'logcat.txt');
const OWN_LOG = join(FOLDER, 'emulator.txt');
const RESULTS = join(ANDROID, 'app', 'build', 'outputs', 'androidTest-results', 'connected');
const NAME = 'volan';
/** Far from 5554, where the emulators of Android Studio begin. */
const PORT = 5580;
export const SERIAL = `emulator-${PORT}`;
const GOOGLE = 'com.google.android.gms';
/** One question to the phone may take this long; a phone that is starting sometimes never answers. */
const ONE_QUESTION_MS = 10_000;
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

/**
 * Asks until the phone is ready. Throws a sentence when the emulator ended or the time is over.
 * @param {{ ready: () => boolean, ended: () => string|null, limitMs: number, now?: () => number, pause?: () => Promise<void> }} phone
 * @returns {Promise<number>} the seconds it took
 */
export async function waitUntilReady({ ready, ended, limitMs, now = () => performance.now(), pause = () => sleep(1000) }) {
  const from = now();
  while (now() - from < limitMs) {
    const end = ended();
    if (end) throw new Error(`The emulator ended before the phone was ready (${end}).`);
    if (ready()) return Math.round((now() - from) / 1000);
    await pause();
  }
  throw new Error(`The emulator did not start within ${limitMs / 60_000} minutes.`);
}

/** The packages of the services of Google in the answer of `pm list packages`. */
export function googleServices(answer) {
  const packages = answer.split(/\r?\n/).filter((l) => l.startsWith('package:')).map((l) => l.slice('package:'.length).trim());
  if (!packages.length) throw new Error('The phone named no packages, so nobody knows what is in the image.');
  return { count: packages.length, found: packages.filter((p) => p === GOOGLE || p.startsWith(`${GOOGLE}.`)) };
}

/** The lines in which Android says why a program fell over. */
export const crashesIn = (log) => log.split(/\r?\n/).filter((l) => /\sE AndroidRuntime\s*:/.test(l));

/**
 * What is wrong with the results, or null. Gradle's own answer is not enough: when the app falls over before the first
 * test, the task of the Android plugin 9.5.3 writes "Process crashed" into its report and is green all the same.
 * @param {{ tests: { name: string, status: string, message: string }[], problems: string[] }} results
 */
export function wrongWith({ tests, problems }) {
  const failed = tests.filter((t) => t.status === 'failed');
  if (failed.length) return `Failed on the emulator:\n${failed.map((t) => `- ${t.name}: ${t.message}`).join('\n')}`;
  if (problems.length) return problems.join('\n');
  return tests.some((t) => t.status === 'passed') ? null : 'No test ran on the emulator.';
}

export function sdk(...path) {
  const home = process.env.ANDROID_HOME;
  if (!home) throw new Error('ANDROID_HOME does not say where the Android tools are.');
  return join(home, ...path);
}
/** The tools written in Java are scripts, which on Windows only a shell can start. */
const script = (name) => sdk('cmdline-tools', 'latest', 'bin', process.platform === 'win32' ? `${name}.bat` : name);
export function call(command, args, options = {}) {
  const shell = /\.bat$/.test(command);
  const quoted = (text) => (shell ? `"${text}"` : text);
  const result = spawnSync(quoted(command), args.map(quoted), { encoding: 'utf8', shell, ...options });
  if (result.error && result.error.code !== 'ETIMEDOUT') throw result.error;
  return result;
}
export function must(what, result) {
  if (result.status !== 0) throw new Error(`${what} failed:\n${result.stdout ?? ''}${result.stderr ?? ''}`);
  return result;
}
const adb = (...args) => call(sdk('platform-tools', 'adb'), ['-s', SERIAL, ...args], { timeout: ONE_QUESTION_MS });
const settings = () => JSON.parse(readFileSync(join(ANDROID, 'tools', 'emulator.json'), 'utf8'));
const environment = () => ({ ...process.env, ANDROID_AVD_HOME: FOLDER });

export async function install() {
  const { image } = settings();
  if (existsSync(sdk('emulator', 'package.xml')) && existsSync(sdk(...image.split(';'), 'package.xml'))) {
    console.log(`Already here: ${image}`);
    return;
  }
  // A server that refuses once is no fault of the change
  for (const pause of [10_000, 30_000, 0]) {
    const result = call(script('sdkmanager'), ['--install', 'emulator', image], { input: 'y\n'.repeat(5), timeout: 240_000 });
    if (result.status === 0) return void console.log(`Installed: ${image}`);
    console.log(`The download failed:\n${`${result.stdout}${result.stderr}`.split(/[\r\n]/).filter((l) => l.trim() && !l.startsWith('[')).slice(-5).join('\n')}`);
    if (pause) await sleep(pause);
  }
  throw new Error(`${image} could not be downloaded in three tries.`);
}

/** All of an open file. From its beginning, because the emulator writes through the same descriptor and moves its place. */
export function contentOf(file) {
  const text = Buffer.alloc(fstatSync(file).size);
  return text.toString('utf8', 0, readSync(file, text, 0, text.length, 0));
}

/** The emulator starts further programs, which would stay behind alone. */
function endAll(emulator) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(emulator.pid), '/t', '/f']);
  else process.kill(-emulator.pid, 'SIGKILL');
}

export async function start() {
  const { image, device, startMinutes } = settings();
  if (adb('get-state').status === 0) throw new Error(`${SERIAL} is already running. End it with: node tools/emulator.mjs stop`);
  rmSync(FOLDER, { recursive: true, force: true });
  mkdirSync(FOLDER, { recursive: true });
  must('Making the phone', call(script('avdmanager'), ['create', 'avd', '--name', NAME, '--package', image, '--device', device], { env: environment() }));
  const out = openSync(OWN_LOG, 'a+');
  const emulator = spawn(sdk('emulator', 'emulator'), ['-avd', NAME, '-port', String(PORT), '-no-window', '-no-audio', '-no-boot-anim', '-no-snapshot',
    '-no-metrics', '-gpu', 'swiftshader', '-logcat', '*:V', '-logcat-output', PHONE_LOG], { env: environment(), detached: true, stdio: ['ignore', out, out] });
  let end = null;
  emulator.on('error', (error) => { end = error.message; });
  emulator.on('exit', (code, signal) => { end ??= signal ?? `exit ${code}`; });
  try {
    const seconds = await waitUntilReady({
      ended: () => end,
      ready: () => adb('shell', 'getprop', 'sys.boot_completed').stdout?.trim() === '1' && adb('shell', 'pm', 'path', 'android').status === 0,
      limitMs: startMinutes * 60_000,
    });
    console.log(`The phone is ready after ${seconds} s.`);
  } catch (error) {
    if (end === null) endAll(emulator);
    const last = contentOf(out).trimEnd().split('\n').slice(-15).join('\n');
    throw new Error(`${error.message} It said last:\n${last || '(nothing)'}`);
  } finally {
    closeSync(out);
    emulator.unref();
  }
}

function check() {
  const { count, found } = googleServices(must('Asking for the packages', adb('shell', 'pm', 'list', 'packages')).stdout);
  if (found.length) throw new Error(`The image has services of Google: ${found.join(', ')}. Nothing may depend on them; choose an image without them in tools/emulator.json.`);
  console.log(`The image has ${count} packages, and ${GOOGLE} is not one of them.`);
}

/** What Gradle is started with; `options` is what stands behind `test` on the command line. */
export function gradleArguments(options = []) {
  const unknown = options.filter((o) => o !== '--offline');
  if (unknown.length) throw new Error(`Unknown: ${unknown.join(' ')}. After "test" there is only --offline.`);
  return ['--console=plain', ...options, 'connectedShrunkAndroidTest'];
}

/** The ports of the phone that lead to the computer, and those they lead to. */
export const reversed = (ports) => ports.map((port, i) => ['reverse', `tcp:${PORTS[i]}`, `tcp:${port}`]);

async function test(...options) {
  const args = gradleArguments(options);
  rmSync(RESULTS, { recursive: true, force: true });
  const windows = process.platform === 'win32';
  const volan = await play([0, 0]);
  let status;
  try {
    for (const way of reversed(volan.ports)) must('Leading the phone to this computer', adb(...way));
    // Not spawnSync: this program has to answer the phone meanwhile
    const gradle = spawn(windows ? 'gradlew.bat' : './gradlew', args,
      { cwd: ANDROID, stdio: 'inherit', shell: windows, env: { ...process.env, ANDROID_SERIAL: SERIAL } });
    status = await new Promise((done, failed) => { gradle.on('error', failed).on('exit', (code, signal) => done(signal ?? code)); });
  } finally {
    await volan.stop();
  }
  const results = collect([RESULTS]);
  const wrong = wrongWith(results);
  if (status !== 0) throw new Error(`Gradle stopped with ${status}. ${wrong ?? ''}`);
  if (wrong) throw new Error(wrong);
  console.log(`${results.tests.length} passed on the emulator: ${results.tests.map((t) => t.name).join(', ')}`);
}

function crash() {
  const lines = existsSync(PHONE_LOG) ? crashesIn(readFileSync(PHONE_LOG, 'utf8')) : [];
  console.log(lines.length ? lines.slice(0, 60).join('\n') : 'The log of the phone names no crash.');
}

export function stop() {
  console.log(adb('emu', 'kill').status === 0 ? 'The emulator is stopped.' : 'No emulator to stop.');
}

async function run() {
  await install();
  await start();
  try {
    check();
    await test();
  } catch (error) {
    crash();
    throw error;
  } finally {
    stop();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const command = { run, install, start, check, test, crash, stop }[process.argv[2] ?? 'run'];
  try {
    if (!command) throw new Error(`Unknown: ${process.argv[2]}. The head of this file says what there is.`);
    await command(...process.argv.slice(3));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
