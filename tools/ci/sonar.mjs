// Prepares the one analysis of SonarQube from what the builds of this run handed over. A part that was not built has no
// coverage, and SonarQube would take that for 0 %, so its folder is left out of the coverage (and only of that).
// A part that was built and handed nothing over is an error. Usage: PARTS='["web"]' node tools/ci/sonar.mjs
import { appendFileSync, closeSync, existsSync, ftruncateSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const HANDED_OVER = '.run/sonar';
const JAVA = ['library', 'test-data', 'business-service'];
/** Where the measured code of a part stands, by its kind; every other kind has none. */
const MEASURED = { devtools: () => 'tools', web: () => 'web/src', android: ({ folder }) => folder };

/** The parts whose tests count lines: { name, folder }, with the short name that the pipeline uses. */
export function measuredParts(parts) {
  const project = parts.find((p) => p.kind === 'devtools').name.slice(0, -'devtools'.length);
  return parts.filter((p) => JAVA.includes(p.kind) || MEASURED[p.kind])
    .map((p) => ({ name: p.name.slice(project.length), folder: MEASURED[p.kind]?.(p) ?? p.folder }));
}

/** A setting of sonar-project.properties as a list. */
export function setting(text, key) {
  const lines = text.replace(/\\\r?\n\s*/g, '').split(/\r?\n/);
  const line = lines.find((l) => l.startsWith(`${key}=`));
  return line ? line.slice(key.length + 1).split(',').map((v) => v.trim()).filter(Boolean) : [];
}

/**
 * @param {{ name: string, folder: string }[]} measured
 * @param {string[]} built the parts that this run built
 * @param {(name: string) => boolean} handedOver
 * @returns {{ missing: string[], unbuilt: string[], exclusions: string[] }}
 */
export function plan(measured, built, handedOver, always = []) {
  const unbuilt = measured.filter((p) => !built.includes(p.name));
  return {
    missing: measured.filter((p) => built.includes(p.name) && !handedOver(p.name)).map((p) => p.name),
    unbuilt: unbuilt.map((p) => p.name),
    exclusions: [...always, ...unbuilt.map((p) => `${p.folder}/**`)],
  };
}

/** The web client is tested in its own folder, so its report names the files from there. */
export const fromTheTop = (lcov, folder) => lcov.replace(/^SF:(?!\/)(.+)$/gm, (line, file) => (file.startsWith(`${folder}/`) ? line : `SF:${folder}/${file.replace(/\\/g, '/')}`));

/** Changes a text file through one open file, so that it cannot be another one between reading and writing. */
export function rewrite(path, change) {
  let file;
  try { file = openSync(path, 'r+'); } catch (error) {
    if (error.code === 'ENOENT') return; // the part was not built
    throw error;
  }
  try {
    const text = Buffer.from(change(readFileSync(file, 'utf8')));
    ftruncateSync(file);
    for (let done = 0; done < text.length;) done += writeSync(file, text, done, text.length - done, done);
  } finally { closeSync(file); }
}

/** actions/download-artifact gives each artifact a folder with its name, but not when it found only one. */
export function giveFolder(folder, expected) {
  if (expected.length !== 1 || !existsSync(folder)) return;
  const name = `sonar-${expected[0]}`;
  const files = readdirSync(folder);
  if (!files.length || files.includes(name)) return;
  mkdirSync(join(folder, name));
  for (const file of files) renameSync(join(folder, file), join(folder, name, file));
}

function main(env) {
  const { repositories } = JSON.parse(readFileSync('agents/repositories.json', 'utf8'));
  const measured = measuredParts(repositories.flatMap((r) => r.parts ?? []));
  const built = JSON.parse(env.PARTS);
  giveFolder(HANDED_OVER, measured.map((p) => p.name).filter((name) => built.includes(name)));
  const settings = readFileSync('sonar-project.properties', 'utf8');
  const always = setting(settings, 'sonar.coverage.exclusions');
  const { missing, unbuilt, exclusions } = plan(measured, built, (name) => existsSync(join(HANDED_OVER, `sonar-${name}`)), always);
  if (missing.length) {
    console.log(`::error::Built, but without classes and coverage for SonarQube: ${missing.join(', ')}`);
    return 1;
  }
  // SonarQube stops when a pattern for classes finds nothing, as in a change without Java
  for (const pattern of ['sonar.java.binaries', 'sonar.java.test.binaries'].flatMap((key) => setting(settings, key))) mkdirSync(pattern.replace('**', 'none'), { recursive: true });
  rewrite(join(HANDED_OVER, 'sonar-web', 'lcov.info'), (lcov) => fromTheTop(lcov, 'web'));
  console.log(`Not built in this run, so without coverage: ${unbuilt.join(', ') || 'none'}`);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `uncovered=${exclusions.join(',')}\n`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.env);
