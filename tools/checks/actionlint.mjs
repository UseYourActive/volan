// Runs actionlint, with shellcheck inside, on the workflows. No check of run.mjs, but a part of its own of the quick
// check: without Docker it cannot run, and that must not hide a broken rule. build-devtools.yml starts it too.
// The checks that need Docker take `docker`, `fetchImage` and `listOf` from here.
// Usage: node tools/checks/actionlint.mjs      Exit: 0 clean, 1 something found, 2 could not run, which is never a pass
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Version 1.7.7
const IMAGE = 'rhysd/actionlint@sha256:887a259a5a534f3c4f36cb02dca341673c6089431057242cdc931e9f133147e9';

// Where an installation puts docker. The list is fixed, because PATH can name a folder where any program can put a
// "docker" of its own. /usr/local/bin is left out for the same reason: on the runners of GitHub everybody can write to it.
export const PLACES = process.platform === 'win32'
  ? ['C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe']
  : ['/usr/bin/docker', '/snap/bin/docker', '/Applications/Docker.app/Contents/Resources/bin/docker'];

/**
 * Starts docker from the first place that has it.
 * @param {string[]} args
 * @param {string[]} places
 * @param {number} [timeout] milliseconds after which it is stopped; without it there is no limit
 * @returns what spawnSync returns; without docker only an `error` that names the places
 */
export function docker(args, places = PLACES, timeout = undefined) {
  const program = places.find((p) => existsSync(p));
  if (!program) return { status: null, error: new Error(`not found as ${places.join(' or ')}`) };
  return spawnSync(program, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout, killSignal: 'SIGKILL' });
}

/**
 * Why a run of docker did not do its work.
 * @param {{ status: number|null, signal?: string|null, stderr?: string|null, error?: Error }} run as spawnSync returns it
 */
export function reasonOf({ status, signal, stderr, error }) {
  if (error) return `docker does not start: ${error.message}`;
  // The last line is the reason, without the hint that docker writes after it.
  const said = (stderr ?? '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("Run 'docker")).at(-1);
  return said ?? (signal ? `stopped by ${signal}` : `exit ${status}`);
}

// Pauses in seconds between the tries, so there is one try more than pauses.
const PAUSES = [5, 10, 20];
const ONE_TRY = 60;
// No try begins later than this after the first. The last one may take ONE_TRY, so all ends after about 150 seconds; the job "rules" has 300.
const LAST_START = 90;

// Words of a registry that is overloaded or out of reach for a moment
const SHORT_OUTAGE = /\b(?:429|500|502|503|504)\b|toomanyrequests|time(?:d )?out|deadline exceeded|connection (?:reset|refused)|no such host|\bEOF\b/i;
// These stay as they are, whatever else the message says: Docker itself does not answer, or the registry has no such image
const LASTING = /connect to the docker (?:api|daemon)|error during connect|pull access denied/i;
// Only at the end of the message
const NOT_FOUND = /not found\s*$/i;

/** The real time. Pausing blocks, because the checks are synchronous. */
const TIME = {
  now: () => performance.now() / 1000,
  pause: (seconds) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000); },
};

/** Why an image could not be fetched, for each way of starting docker: nobody waits twice for the same image. */
const failures = new WeakMap();

/**
 * Makes sure that an image is there, and waits out a short outage of its registry. Call it before `docker run --pull never`.
 * @param {string} image
 * @param {typeof docker} start starts docker
 * @param {typeof TIME} time the clock and the pause, both in seconds
 * @returns {string|null} why the image is not there, or null when it is
 */
export function fetchImage(image, start = docker, time = TIME) {
  if (!failures.has(start)) failures.set(start, new Map());
  const known = failures.get(start);
  if (!known.has(image)) {
    const reason = pull(image, start, time);
    if (reason === null) return null;
    known.set(image, reason);
  }
  return known.get(image);
}

function pull(image, start, time) {
  if (start(['image', 'inspect', image]).status === 0) return null;
  const first = time.now();
  for (let tries = 1; ; tries += 1) {
    const run = start(['pull', '-q', image], undefined, ONE_TRY * 1000);
    if (!run.error && run.status === 0) return null;
    const tooSlow = run.error?.code === 'ETIMEDOUT';
    const reason = tooSlow ? `docker pull did not end within ${ONE_TRY} seconds` : reasonOf(run);
    const said = run.stderr ?? '';
    const again = tooSlow || (!run.error && SHORT_OUTAGE.test(said) && !LASTING.test(said) && !NOT_FOUND.test(said));
    const pause = PAUSES[tries - 1];
    if (!again || pause === undefined || time.now() + pause - first > LAST_START) {
      return tries === 1 ? reason : `${image} could not be fetched in ${tries} tries: ${reason}`;
    }
    time.pause(pause);
  }
}

/**
 * The list a tool printed as JSON. It has to fit the exit code, 0 for an empty list and 1 for findings: Docker that is
 * not running also ends with 1, but prints no list.
 * @param {string} tool its name for the message
 * @param {{ status: number|null, signal?: string|null, stdout?: string|null, stderr?: string|null, error?: Error }} run as spawnSync returns it
 * @throws when the tool did not run to its end, so that this is never a pass
 */
export function listOf(tool, run) {
  let found = null;
  try { found = JSON.parse(run.stdout); } catch { /* said below */ }
  if (run.error || !Array.isArray(found) || run.status !== (found.length ? 1 : 0)) throw new Error(`${tool}: ${reasonOf(run)}`);
  return found;
}

/**
 * What a run of the image means. Docker that is not running also ends with 1, but then nothing is on stdout.
 * @param {{ status: number|null, signal?: string|null, stdout?: string|null, stderr?: string|null, error?: Error }} run as spawnSync returns it
 * @returns {{ code: 0|1|2, text: string }} the exit code of this script and what it prints
 */
export function judge({ status, signal, stdout, stderr, error }) {
  const found = (stdout ?? '').trim();
  if (!error && status === 0) return { code: 0, text: 'ok    actionlint: nothing found' };
  if (!error && status === 1 && found) return { code: 1, text: found };
  return { code: 2, text: `BROKEN actionlint could not run: ${reasonOf({ status, signal, stderr, error })}` };
}

/**
 * Runs actionlint on the workflows below root.
 * @param {string} root
 * @param {typeof docker} start starts docker
 * @param {typeof TIME} time
 * @returns as `judge`
 */
export function actionlint(root, start = docker, time = TIME) {
  const missing = fetchImage(IMAGE, start, time);
  if (missing) return { code: 2, text: `BROKEN actionlint could not run: ${missing}` };
  // -oneline leaves out the quoted line of the workflow. A message can still quote its words, so quick.mjs takes exit 1
  // as a finding whatever the text says.
  return judge(start(['run', '--rm', '--pull', 'never', '-v', `${root}:/repo:ro`, '-w', '/repo', IMAGE, '-no-color', '-oneline']));
}

function main() {
  const { code, text } = actionlint(fileURLToPath(new URL('../..', import.meta.url)));
  console.log(text);
  return code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
