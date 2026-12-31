// Mutation tests for Java: PIT puts small mistakes into the code, and a good test fails for each of them. For a pull
// request only the classes it changes, once a week all. Tests that start Quarkus are left out: a start for every mistake
// would take hours. The limit is `mutation.threshold` in the parent build file.
// Usage: node tools/ci/mutation.mjs [--base <commit>]      without --base: all classes
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const MAIN = /^(?:(.+)\/)?src\/main\/java\/(.+)\.java$/;
const TEST = /^(?:.+\/)?src\/test\/java\/(.+)\.java$/;
const name = (path) => path.replaceAll('/', '.');

/** What PIT gets: the classes with their inner ones, per module, and the tests it must not start. */
export function plan({ changed, files, read }) {
  const modules = new Map();
  for (const file of changed) {
    const [, module = '.', path] = MAIN.exec(file) ?? [];
    // A file that was deleted is still among the changes; package-info holds no code
    if (!path || !files.includes(file) || path.endsWith('package-info')) continue;
    modules.set(module, [...(modules.get(module) ?? []), name(path), `${name(path)}$*`]);
  }
  const slow = files.filter((f) => TEST.test(f) && /@Quarkus(Integration)?Test\b/.test(read(f))).map((f) => name(TEST.exec(f)[1]));
  return { modules, slow };
}

function javaFiles(root) {
  return readdirSync(root, { recursive: true }).map((f) => f.split(sep).join('/'))
    .filter((f) => f.endsWith('.java') && !/(^|\/)(target|node_modules)\//.test(f));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf('--base');
  const files = javaFiles('.');
  const changed = at < 0 ? files : execFileSync('git', ['diff', '--relative', '--name-only', `${process.argv[at + 1]}...HEAD`], { encoding: 'utf8' }).split('\n');
  const { modules, slow } = plan({ changed, files, read: (f) => readFileSync(join('.', f), 'utf8') });
  if (!modules.size) console.log('No Java class changed, so there is nothing to try');
  let failed = false;
  for (const [module, classes] of modules) {
    console.log(`\n${module}: ${classes.length / 2} classes`);
    const args = ['-B', '-ntp', '-pl', module, '-am', '-Djacoco.skip', 'test-compile', 'org.pitest:pitest-maven:mutationCoverage',
      `-DtargetClasses=${classes.join(',')}`, `-DexcludedTestClasses=${slow.join(',') || 'none.at.All'}`];
    const windows = process.platform === 'win32'; // mvn is a .cmd there, which only starts through a shell
    failed = spawnSync('mvn', windows ? args.map((a) => `"${a}"`) : args, { stdio: 'inherit', shell: windows }).status !== 0 || failed;
  }
  process.exit(failed ? 1 : 0);
}
