// Quick check before work is handed in: the checks of this folder, and the build and tests of only what changed since
// main (commits, staged, unstaged and new files). Prints one line per part, and for a failure the lines that matter.
// The full output is in .run/check.log, the result with the checked files in .run/check.json (the agents read it).
// Usage: node tools/checks/quick.mjs [--base <ref>] [--list]      Exit: 0 passed, 1 failed, 2 could not run
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { partsIn } from './lib.mjs';

export const RESULT_FILE = '.run/check.json';
const git = (args, options = {}) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });

/** Changed files, a moved one with both names; -z because Git otherwise rewrites names that are not plain letters. */
export function changedFiles(base) {
  const ref = base ?? ['origin/main', 'main'].find((r) => spawnSync('git', ['rev-parse', '-q', '--verify', r]).status === 0);
  const since = ref ? git(['merge-base', ref, 'HEAD']).trim() : 'HEAD';
  const list = git(['diff', '--name-only', '--no-renames', '-z', since]) + git(['ls-files', '--others', '--exclude-standard', '-z']);
  return { ref, files: [...new Set(list.split('\0'))].filter(Boolean) };
}

/** The modules a pom.xml names: always built, and by the profile that adds them. */
export function modulesOf(pom) {
  const names = (text) => [...text.matchAll(/<module>([^<]+)<\/module>/g)].map((m) => m[1].trim());
  const profiles = new Map([...pom.matchAll(/<profile>([\s\S]*?)<\/profile>/g)]
    .map(([, text]) => [/<id>([^<]+)<\/id>/.exec(text)?.[1], names(text)]));
  return { always: names(pom.replace(/<profiles>[\s\S]*<\/profiles>/, '')), profiles };
}

/** What actionlint reads (it compares workflows with the inputs of our own actions), and the script that starts it. */
const FOR_ACTIONLINT = /^(\.github\/(workflows\/|actions\/|actionlint\.ya?ml$)|tools\/checks\/actionlint\.mjs$)/;

/**
 * What to run for the changed files. Pure, so it can be tested.
 * @param {string[]} files
 * @param {{ ref?: string, pom?: string|null, scripts?: object|null, gradle?: string[]|null, tools?: boolean }} repository the text of pom.xml, the
 *   scripts of package.json, the tasks for the wrapper of Gradle when there is one
 */
export function plan(files, { ref, pom = null, scripts = null, gradle = null, tools = false }) {
  if (!files.length) return [];
  const parts = [{ name: 'rules', cmd: 'node', args: ['tools/checks/run.mjs', ...(ref ? ['--base', ref] : [])] }];
  if (tools && files.some((f) => f.startsWith('tools/') || f.startsWith('agents/') || f.startsWith('.github/'))) {
    parts.push({ name: 'tests of the tools', cmd: 'node', args: ['--test', 'tools/**/*.test.mjs'] });
  }
  if (tools && files.some((f) => FOR_ACTIONLINT.test(f))) {
    parts.push({ name: 'actionlint', cmd: 'node', args: ['tools/checks/actionlint.mjs'], found: 1 });
  }
  if (pom) {
    const { always, profiles } = modulesOf(pom);
    const inModule = (module) => files.some((f) => f.startsWith(`${module}/`));
    const every = files.includes('pom.xml');
    const changed = every ? always : always.filter(inModule);
    // Scripts of the database are outside the modules, but classes are generated from them.
    if (files.some((f) => f.startsWith('db-migration/')) && always.includes('app') && !changed.includes('app')) changed.push('app');
    if (changed.length) parts.push({ name: `build and tests (${changed.join(', ')})`, cmd: 'mvn', args: ['-B', '-ntp', 'verify', '-pl', changed.join(','), '-am', '-amd'] });
    for (const [profile, modules] of profiles) {
      // These need the running service, so they are only compiled here.
      const touched = modules.filter((m) => !always.includes(m) && (every || inModule(m)));
      if (touched.length) parts.push({ name: `compile (${touched.join(', ')})`, cmd: 'mvn', args: ['-B', '-ntp', 'test-compile', '-P', profile, '-pl', touched.join(','), '-am'] });
    }
  }
  const code = files.some((f) => !/^(?:(?:docs|agents|\.github|tools)\/.*|.*\.md)$/.test(f));
  if (scripts && code) {
    for (const name of ['lint', 'test', 'build'].filter((s) => scripts[s])) parts.push({ name: `npm run ${name}`, cmd: 'npm', args: ['run', '-s', name] });
  }
  if (gradle && code) parts.push({ name: 'check and build', cmd: './gradlew', args: ['--console=plain', ...gradle] });
  return parts;
}

/** The tasks of Gradle for a folder, or null without its wrapper. An Android app is also put together: "check" does not do that. */
export function gradleTasks(folder) {
  if (!existsSync(join(folder, 'gradlew'))) return null;
  return ['check', ...(existsSync(join(folder, 'app/src/main/AndroidManifest.xml')) ? ['assembleDebug'] : [])];
}

/** What every Java part of a whole project needs, in this order. */
const LIBRARIES = ['library', 'test-data'];
/**
 * What to run in a repository that holds the whole project: the rules once, and of each changed part its own build.
 * @param {string[]} files
 * @param {{ folder: string, kind: string, pom?, scripts?, gradle?, tools? }[]} parts what stands in folders; `root` is everything else
 */
export function planParts(files, parts, root) {
  const inside = (folder) => files.filter((f) => f.startsWith(`${folder}/`)).map((f) => f.slice(folder.length + 1));
  const rest = files.filter((f) => !parts.some((p) => f.startsWith(`${p.folder}/`)));
  // The pom.xml of the root only names the parts
  const result = rest.length ? plan(rest, { ...root, pom: null }) : plan(files.slice(0, 1), { ref: root.ref });
  const built = parts.flatMap((part) => plan(inside(part.folder), { ...part, ref: undefined }).filter((p) => p.name !== 'rules')
    .map((p) => ({ ...p, name: `${part.folder}: ${p.name}`, cwd: part.folder })));
  const changed = parts.filter((p) => built.some((b) => b.cmd === 'mvn' && b.cwd === p.folder));
  const needed = LIBRARIES.flatMap((kind, i) => (changed.some((p) => !LIBRARIES.includes(p.kind) || LIBRARIES.indexOf(p.kind) > i) ? parts.filter((p) => p.kind === kind) : []));
  return [...result, ...needed.map((p) => ({ name: `${p.folder}: for the parts that use it`, cmd: 'mvn', args: ['-B', '-ntp', '-q', 'install', '-DskipTests'], cwd: p.folder })), ...built];
}

const PROBLEM = [/^\[ERROR\]/, /^\s*(not ok|✖|✗|×|FAIL)/, /^(FAIL|BROKEN)\s/, /^\s+\S+:\d+ /, /\.(java|kts?|xml|ts|html|mjs|ya?ml):\[?\d+/, /^\S+ > .* FAILED$|^Execution failed for task/, /AssertionError|expected .* (but|to)/i];
const NOISE = /^\s*at |node:internal|^\[ERROR\]\s*$|^\[ERROR\] (->|To see|Re-run|For more|\[Help)/;
/** The lines of a failed part that say what is wrong; without any, its last ones. */
export function problems(output, max = 20) {
  const lines = output.split(/\r?\n/).map((l) => l.replace(/\x1b\[[0-9;]*m/g, '').trimEnd()).filter(Boolean);
  const hits = [...new Set(lines.filter((l) => !NOISE.test(l) && PROBLEM.some((p) => p.test(l))))];
  return (hits.length ? hits : lines.slice(-10)).slice(0, max).map((l) => (l.length > 220 ? `${l.slice(0, 217)}...` : l));
}

const UNABLE = /Could not transfer artifact|UnknownHostException|Network is unreachable|Connection timed out|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|Could not (GET|HEAD) '|SDK location not found|spawn \S+ ENOENT|Could not find a valid Docker environment|docker daemon running|status code: 40[13]|^BROKEN /im;
/** Why a part could not run at all (no network, no program, no right to read a library), or null when it found a problem. */
export function unableReason(output) {
  const line = output.split(/\r?\n/).find((l) => UNABLE.test(l));
  return line ? line.replace(/^\[ERROR\]\s*/, '').trim().slice(0, 200) : null;
}

/**
 * How a part ended. `found` of a part is the exit code that alone means a problem was found, whatever the text says:
 * a message of actionlint can quote words of the workflow that look like an outage.
 */
export function outcomeOf({ name, found }, status, out) {
  const reason = status === 0 || (found !== undefined && status === found) ? null : unableReason(out);
  return { name, state: status === 0 ? 'passed' : reason ? 'unable' : 'failed', reason, out };
}

export function resultOf(outcomes, stamp) {
  const failed = outcomes.filter((o) => o.state === 'failed');
  const unable = outcomes.filter((o) => o.state === 'unable');
  const state = failed.length ? 'failed' : unable.length ? 'unable' : 'passed';
  const reason = state === 'failed' ? failed.map((f) => f.name).join('; ') : unable.map((u) => `${u.name}: ${u.reason}`).join('; ');
  return { state, ...stamp, parts: outcomes.map((o) => o.name), ...(reason ? { reason } : {}), at: new Date().toISOString() };
}

/** The tree of the files as `git add -A` would commit them, so a commit of exactly these still counts as checked. */
export function workingTree() {
  const index = join('.run', `index-${process.pid}`);
  const env = { ...process.env, GIT_INDEX_FILE: index };
  try {
    git(['read-tree', 'HEAD'], { env });
    git(['add', '-A'], { env, stdio: ['ignore', 'pipe', 'ignore'] });
    return git(['write-tree'], { env }).trim();
  } finally {
    rmSync(index, { force: true });
  }
}

const text = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null);

async function main(argv) {
  process.chdir(git(['rev-parse', '--show-toplevel']).trim());
  const at = argv.indexOf('--base');
  const { ref, files } = changedFiles(at < 0 ? undefined : argv[at + 1]);
  const about = (folder) => {
    const packageJson = text(join(folder, 'package.json'));
    return { ref, pom: text(join(folder, 'pom.xml')), scripts: packageJson && JSON.parse(packageJson).scripts, gradle: gradleTasks(folder), tools: existsSync(join(folder, 'tools')) };
  };
  const inside = partsIn('.');
  const parts = inside.length ? planParts(files, inside.map((p) => ({ ...p, ...about(p.folder) })), about('.')) : plan(files, about('.'));
  if (argv.includes('--list')) {
    for (const p of parts) console.log(`${p.name}: ${p.cmd} ${p.args.join(' ')}${p.cwd ? `   (in ${p.cwd})` : ''}`);
    return 0;
  }
  mkdirSync('.run', { recursive: true });
  const stamp = { commit: git(['rev-parse', 'HEAD']).trim(), tree: workingTree() };
  const log = [`changed: ${files.join(' ') || '(none)'}`];
  const run = (part) => new Promise((done) => {
    const started = Date.now();
    let out = '';
    // On Windows mvn, npm and gradlew are scripts, which only a shell can start; every argument here comes from this file or is a module name.
    const windows = process.platform === 'win32' && part.cmd !== 'node';
    const child = spawn(windows ? part.cmd.replace('./gradlew', 'gradlew.bat') : part.cmd, windows ? part.args.map((a) => `"${a}"`) : part.args, { cwd: part.cwd, stdio: ['ignore', 'pipe', 'pipe'], shell: windows });
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    const end = (status, error) => {
      if (error) out += `\n${error}`;
      log.push(`\n=== ${part.name} (${Math.round((Date.now() - started) / 1000)} s, exit ${status})\n$ ${part.cmd} ${part.args.join(' ')}\n${out}`);
      done(outcomeOf(part, status, out));
    };
    child.on('error', (error) => end(null, error));
    child.on('close', (status) => { if (status !== null) end(status); });
  });
  // Parts with the same program write to the same folders, so they run one after the other; the rest side by side.
  const chains = Map.groupBy(parts, (p) => p.cmd);
  const outcomes = (await Promise.all([...chains.values()].map(async (chain) => {
    const results = [];
    for (const part of chain) results.push(await run(part));
    return results;
  }))).flat();
  writeFileSync('.run/check.log', log.join('\n'));
  const result = resultOf(outcomes, stamp);
  writeFileSync(RESULT_FILE, `${JSON.stringify(result, null, 2)}\n`);
  for (const o of outcomes) {
    console.log(`${{ passed: 'ok    ', failed: 'FAILED', unable: 'UNABLE' }[o.state]} ${o.name}${o.state === 'unable' ? `: ${o.reason}` : ''}`);
    if (o.state === 'failed') for (const line of problems(o.out)) console.log(`       ${line}`);
  }
  console.log(`${files.length} changed files, ${result.state}. Full output: .run/check.log`);
  return { passed: 0, failed: 1, unable: 2 }[result.state];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.argv.slice(2));
