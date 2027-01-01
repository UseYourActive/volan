// Looks things up with the Android command line of Google, for whoever builds the app: its documentation and its ready
// instructions ("skills"). Only a help: no build, test or check may need it.
// Usage, in android/:
//   node tools/android-cli.mjs docs search "runtime permission location"   the pages that fit, each with a kb:// address
//   node tools/android-cli.mjs docs fetch <kb://...>                       one of these pages, or an instruction, as text
//   node tools/android-cli.mjs skills list | find <word>                   which instructions there are
// Exit: that of the program; 1 when it was not started, with the reason
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Everything the program keeps is here too, about 250 MB with the documentation. */
const FOLDER = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'build', 'android-cli');
export const VERSION = '1.1.17205650';
/**
 * The program itself, not the small "android" that Google offers for installing: that one loads this file on its first
 * start and runs it without comparing anything. There is only "latest", so the checksum fixes the version.
 * What this file unpacks from itself into the folder (its Java) is not compared again: who can change that can change
 * this script too.
 */
const LATEST = 'https://dl.google.com/android/cli/latest';
export const PROGRAMS = {
  'linux-x64': { path: 'linux_x86_64/android-cli', sha256: 'b212fd14721f4d8eb384da72901230546bc67277a211eb1f41ef32f964896981' },
  'win32-x64': { path: 'windows_x86_64/android-cli.exe', sha256: '9ee3c5314655b8b52b4f3599be63a46ba84f8d5aa0f11c768178415c052378f1' },
};
/**
 * Only what loads texts. Missing on purpose: `skills add` copies the instructions of Google into the project (`docs fetch`
 * shows them), and `analyze` and `preview` load "packs", which are programs that are started without comparing anything.
 * Before a command is added here, watch what it loads and starts.
 */
const PASSED_ON = { docs: ['search', 'fetch'], skills: ['list', 'find'] };
/** Said with every failure, so that nobody waits for the tool. */
const WITHOUT = 'Go on without it: a page of developer.android.com with ".md" behind its address is plain text.';
const TRY_MS = 180_000;
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
const sha256 = (content) => createHash('sha256').update(content).digest('hex');

/**
 * What the program is started with, always without usage data.
 * @param {string[]} args what the caller wrote
 */
export function argumentsFor(args) {
  // "--no-metrics=false" would switch the usage data on again
  const [command, ...rest] = args.filter((a) => !/^--no-metrics(=|$)/.test(a));
  if (!Object.hasOwn(PASSED_ON, command ?? '')) {
    throw new Error(`Not passed on: ${command ?? '(nothing)'}. There is only ${Object.keys(PASSED_ON).join(', ')}.`);
  }
  const parts = PASSED_ON[command];
  if (!parts.includes(rest[0])) {
    throw new Error(`Not passed on: ${command} ${rest[0] ?? '(nothing)'}. After "${command}" there is only ${parts.join(', ')}.`);
  }
  return ['--no-metrics', command, ...rest];
}

/** Loads a file; a server that refuses or a lost connection gets two more tries within 40 seconds. */
async function download(url, { load, pause }) {
  for (const wait of [10_000, 30_000, null]) {
    let problem;
    try {
      const answer = await load(url, { signal: AbortSignal.timeout(TRY_MS) });
      if (answer.ok) return Buffer.from(await answer.arrayBuffer());
      problem = `${url} answered ${answer.status}`;
      if (answer.status !== 429 && answer.status < 500) throw Object.assign(new Error(problem), { final: true });
    } catch (error) {
      if (error.final) throw error;
      problem = `${url}: ${error.cause?.message || error.message}`;
    }
    if (wait === null) throw new Error(problem);
    console.error(`${problem}. Next try in ${wait / 1000} s.`);
    await pause(wait);
  }
}

/** The kept file, or null when there is none. */
function kept(file) {
  try {
    return readFileSync(file);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

/**
 * The path of the program, which is loaded when it is missing or changed. Throws when it is not the file we know.
 * @param {{ platform?: string, folder?: string, programs?: object, load?: typeof fetch, pause?: (ms: number) => Promise<void> }} from
 */
export async function program({
  platform = `${process.platform}-${process.arch}`, folder = FOLDER, programs = PROGRAMS, load = fetch, pause = sleep,
} = {}) {
  const wanted = programs[platform];
  if (!wanted) throw new Error(`There is no known file of the Android command line for ${platform}, only for ${Object.keys(programs).join(', ')}.`);
  const file = join(folder, VERSION, wanted.path.split('/').at(-1));
  const old = kept(file);
  if (old && sha256(old) === wanted.sha256) return file;
  const content = await download(`${LATEST}/${wanted.path}`, { load, pause });
  const found = sha256(content);
  if (found !== wanted.sha256) {
    throw new Error(`The Android command line was not started: the publisher offers another file than version ${VERSION} `
      + `(checksum ${found}, expected ${wanted.sha256}). Whoever has tried the new version changes both in tools/android-cli.mjs.`);
  }
  mkdirSync(dirname(file), { recursive: true });
  // Under another name first, so that a second call never starts half a file
  const part = `${file}.${process.pid}`;
  writeFileSync(part, content, { mode: 0o755 });
  renameSync(part, file);
  return file;
}

/**
 * The environment of the program. Without its own variables: some of them name another server to load from.
 * @param {string} home where the program keeps its files
 */
function environment(home) {
  const own = Object.entries(process.env).filter(([name]) => !/^ANDROID_CLI_/i.test(name));
  return { ...Object.fromEntries(own), ANDROID_USER_HOME: home };
}

/** Once a day the program asks for a new version and sends an id, also with --no-metrics. It does not when it "just asked". */
function skipUpdateCheck(home) {
  mkdirSync(join(home, 'cli'), { recursive: true });
  writeFileSync(join(home, 'cli', 'last_update_check'), String(Math.floor(Date.now() / 1000)));
}

/**
 * Starts the program and returns its exit code.
 * @param {string[]} args
 * @param {{ start?: typeof spawnSync, folder?: string }} options also those of `program`
 */
export async function run(args, { start = spawnSync, folder = FOLDER, ...from } = {}) {
  const passed = argumentsFor(args);
  let file;
  try {
    file = await program({ folder, ...from });
  } catch (error) {
    throw new Error(`${error.message}\n${WITHOUT}`, { cause: error });
  }
  const home = join(folder, 'home');
  skipUpdateCheck(home);
  const { status, signal, error } = start(file, passed, { stdio: 'inherit', env: environment(home) });
  if (error) throw new Error(`The Android command line does not start: ${error.message}\n${WITHOUT}`, { cause: error });
  if (signal) throw new Error(`The Android command line was stopped by ${signal}.`);
  return status;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await run(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
