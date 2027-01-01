// Runs actionlint, with shellcheck inside, on the workflows. No check of run.mjs, but a part of its own of the quick
// check: without Docker it cannot run, and that must not hide a broken rule. build-devtools.yml starts it too.
// Usage: node tools/checks/actionlint.mjs      Exit: 0 clean, 1 something found, 2 could not run, which is never a pass
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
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
 * @returns what spawnSync returns; without docker only an `error` that names the places
 */
export function docker(args, places = PLACES) {
  const program = places.find((p) => existsSync(p));
  if (!program) return { status: null, error: new Error(`not found as ${places.join(' or ')}`) };
  return spawnSync(program, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/**
 * Why a run of docker did not do its work.
 * @param {{ status: number|null, signal?: string|null, stderr?: string|null, error?: Error }} run as spawnSync returns it
 */
export function reasonOf({ status, signal, stderr, error }) {
  if (error) return `docker does not start: ${error.message}`;
  // The last line is the reason: before it stands the progress of the download, after it only a hint.
  const said = (stderr ?? '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("Run 'docker")).at(-1);
  return said ?? (signal ? `stopped by ${signal}` : `exit ${status}`);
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

function main() {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  // -oneline leaves out the quoted line of the workflow. A message can still quote its words, so quick.mjs takes exit 1
  // as a finding whatever the text says.
  const { code, text } = judge(docker(['run', '--rm', '-v', `${root}:/repo:ro`, '-w', '/repo', IMAGE, '-no-color', '-oneline']));
  console.log(text);
  return code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
