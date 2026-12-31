import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, matchesGlob, resolve } from 'node:path';
import { test } from 'node:test';
import { fromTheTop, giveFolder, HANDED_OVER, measuredParts, plan, rewrite, setting } from './sonar.mjs';

const settings = readFileSync('sonar-project.properties', 'utf8');
const checks = readFileSync('.github/workflows/checks.yml', 'utf8');
const job = (name) => new RegExp(`^ {2}${name}:\\n([\\s\\S]*?)(?=^ {2}[\\w-]+:\\n|(?![\\s\\S]))`, 'm').exec(checks)[1];
const parts = JSON.parse(readFileSync('agents/repositories.json', 'utf8')).repositories.flatMap((r) => r.parts);
const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0').filter((f) => f && existsSync(f));
const has = (key, file) => setting(settings, key).some((p) => matchesGlob(file, p));
const under = (key, file) => setting(settings, key).some((folder) => file.startsWith(`${folder}/`));
const isSource = (file) => under('sonar.sources', file) && !has('sonar.exclusions', file);
const isTest = (file) => under('sonar.tests', file) && has('sonar.test.inclusions', file) && !has('sonar.test.exclusions', file);

test('the analysis covers every folder with code', () => {
  const sources = setting(settings, 'sonar.sources');
  for (const folder of ['services', 'commons', 'test-data-generator', 'android', 'web/src', 'tools']) assert.ok(sources.includes(folder), folder);
  for (const folder of [...sources, ...setting(settings, 'sonar.tests')]) assert.ok(existsSync(folder), `${folder} is not there, and SonarQube would stop`);
  for (const { name, folder } of parts.filter((p) => p.folder)) assert.ok(sources.some((s) => `${folder}/`.startsWith(`${s}/`) || s.startsWith(`${folder}/`)), name);
});

test('every file with code is a source or a test, and never both', () => {
  // At the top of web/ and in .vitepress/ stand only settings of programs
  const code = tracked.filter((f) => /\.(java|kt|ts|mjs)$/.test(f) && !/^web\/[^/]+$|^\.vitepress\/|(^|\/)generated\//.test(f));
  assert.ok(code.length > 300);
  assert.deepEqual(code.filter((f) => !isSource(f) && !isTest(f)), []);
  assert.deepEqual(code.filter((f) => isSource(f) && isTest(f)), []);
  assert.ok(isTest('services/garage/app/src/test/java/A.java') && isTest('web/src/app/a.spec.ts') && isTest('tools/ci/a.test.mjs'));
  assert.ok(isSource('services/garage/app/src/main/java/A.java') && isSource('web/src/app/a.ts') && isSource('tools/ci/a.mjs'));
});

test('no part whose tests count lines is left out of the coverage for good', () => {
  for (const file of ['services/garage/app/src/main/java/A.java', 'commons/core/src/main/java/A.java', 'test-data-generator/src/main/java/A.java',
    'android/app/src/main/kotlin/A.kt', 'web/src/app/a.ts', 'tools/ci/a.mjs']) assert.equal(has('sonar.coverage.exclusions', file), false, file);
});

test('the page that only the emulator opens has no coverage, and is still looked at', () => {
  const pages = tracked.filter((f) => f.startsWith('android/app/src/shrunk/') && f.endsWith('.kt'));
  assert.ok(pages.length > 0);
  for (const file of pages) assert.ok(isSource(file) && has('sonar.coverage.exclusions', file), file);
});

test('the build of every measured part hands its results over, where the settings look for them', () => {
  const found = measuredParts(parts);
  assert.deepEqual(found.map((p) => p.name), ['devtools', 'commons', 'test-data-generator', 'garage', 'web', 'android']);
  const needs = /needs: \[([^\]]+)\]/.exec(job('sonarqube'))[1].split(', ');
  for (const { name } of found) {
    const build = readFileSync(`.github/workflows/build-${name}.yml`, 'utf8');
    assert.match(build, new RegExp(`^ +name: sonar-${name}( |$)`, 'm'), name);
    assert.ok(needs.includes(`build-${name}`), name);
    assert.doesNotMatch(build, /SONAR_TOKEN|sonar-maven-plugin/, 'only one analysis');
  }
  const jacoco = setting(settings, 'sonar.coverage.jacoco.xmlReportPaths');
  assert.ok(jacoco.some((p) => matchesGlob('.run/sonar/sonar-garage/app/target/site/jacoco/jacoco.xml', p)));
  assert.ok(jacoco.some((p) => matchesGlob('.run/sonar/sonar-android/app/build/reports/kover/reportDebug.xml', p)));
  for (const name of ['web', 'devtools']) assert.ok(setting(settings, 'sonar.javascript.lcov.reportPaths').includes(`.run/sonar/sonar-${name}/lcov.info`));
});

test('the job builds and tests nothing, waits for the quality gate, and ci-ok waits for the job', () => {
  const sonar = job('sonarqube');
  assert.doesNotMatch(sonar, /mvn |gradlew|npm |node --test/);
  assert.match(sonar, /-Dsonar\.qualitygate\.wait=\$\{\{ github\.event_name == 'pull_request' \}\}/); // on main it only reports
  assert.doesNotMatch(sonar, /continue-on-error/);
  assert.match(/needs: \[([^\]]+)\]/.exec(job('ci-ok'))[1], /\bsonarqube\b/);
});

const bash = spawnSync('bash', ['--version']).status === 0;
const script = (text) => /^ +run: \|\n((?: {10}.*\n?)+)/m.exec(text)[1].replace(/^ {10}/gm, '');
const run = (text, env) => spawnSync('bash', ['-e', '-c', text], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });

test('a red quality gate makes ci-ok red', { skip: !bash }, () => {
  const text = script(job('ci-ok'));
  assert.equal(run(text, { RESULTS: 'success skipped success' }).status, 0);
  assert.equal(run(text, { RESULTS: 'success skipped failure' }).status, 1);
});

test('without a token the job says so in one line and stays green', { skip: !bash }, () => {
  const folder = mkdtempSync(join(tmpdir(), 'sonar-'));
  try {
    const output = join(folder, 'output');
    writeFileSync(output, '');
    const env = { GITHUB_OUTPUT: output, GITHUB_REPOSITORY: 'somebody/shop', SONAR_ORGANIZATION: 'somebody' };
    const without = run(script(job('sonarqube')), { ...env, SONAR_TOKEN: '' });
    assert.equal(without.status, 0);
    assert.equal(without.stdout, '::notice::SonarQube is not set up for this run\n');
    assert.equal(readFileSync(output, 'utf8'), '');
    const steps = job('sonarqube').split(/^ {6}- /m).slice(2);
    for (const step of steps) assert.match(step, /^ {8}if: steps\.sonar\.outputs\.project$/m);
    assert.equal(run(script(job('sonarqube')), { ...env, SONAR_TOKEN: 'made-up' }).status, 0);
    assert.equal(readFileSync(output, 'utf8'), 'project=somebody_shop\n');
  } finally { rmSync(folder, { recursive: true }); }
});

test('a part that was not built is left out of the coverage, and one that handed nothing over is an error', () => {
  const measured = [{ name: 'garage', folder: 'services/garage' }, { name: 'web', folder: 'web/src' }];
  assert.deepEqual(plan(measured, ['web', 'iac'], () => true, ['iac/**']), { missing: [], unbuilt: ['garage'], exclusions: ['iac/**', 'services/garage/**'] });
  assert.deepEqual(plan(measured, ['garage', 'web'], (name) => name === 'web').missing, ['garage']);
  assert.deepEqual(plan(measured, [], () => false), { missing: [], unbuilt: ['garage', 'web'], exclusions: ['services/garage/**', 'web/src/**'] });
});

test('a single artifact gets the folder that several have', () => {
  const folder = mkdtempSync(join(tmpdir(), 'sonar-'));
  try {
    writeFileSync(join(folder, 'lcov.info'), 'x');
    giveFolder(folder, ['web', 'garage']);
    assert.deepEqual(readdirSync(folder), ['lcov.info'], 'one of two is missing, which is an error later');
    giveFolder(folder, ['web']);
    giveFolder(folder, ['web']);
    assert.deepEqual(readdirSync(folder), ['sonar-web']);
    assert.deepEqual(readdirSync(join(folder, 'sonar-web')), ['lcov.info']);
    mkdirSync(join(folder, 'empty'));
    giveFolder(join(folder, 'empty'), ['web']);
    assert.deepEqual(readdirSync(join(folder, 'empty')), []);
  } finally { rmSync(folder, { recursive: true }); }
});

test('a report is changed in place, whether it gets longer or shorter, and one that is not there stays away', () => {
  const folder = mkdtempSync(join(tmpdir(), 'sonar-'));
  try {
    const file = join(folder, 'lcov.info');
    writeFileSync(file, 'SF:src/ä.ts\n');
    for (const text of ['SF:web/src/ä.ts\n', 'x', '']) {
      rewrite(file, () => text);
      assert.equal(readFileSync(file, 'utf8'), text);
    }
    rewrite(join(folder, 'none'), () => 'x');
    assert.deepEqual(readdirSync(folder), ['lcov.info']);
    assert.throws(() => rewrite(join(file, 'below'), () => 'x'), { code: 'ENOTDIR' });
  } finally { rmSync(folder, { recursive: true }); }
});

test('the whole step, for a change of the web client only and for a build that handed nothing over', () => {
  const folder = mkdtempSync(join(tmpdir(), 'sonar-'));
  try {
    mkdirSync(join(folder, 'agents'));
    mkdirSync(join(folder, HANDED_OVER), { recursive: true });
    for (const file of ['agents/repositories.json', 'sonar-project.properties']) copyFileSync(file, join(folder, file));
    writeFileSync(join(folder, HANDED_OVER, 'lcov.info'), 'SF:src/a.ts\n');
    const step = (...built) => spawnSync(process.execPath, [resolve('tools/ci/sonar.mjs')], { cwd: folder, encoding: 'utf8', env: { ...process.env, PARTS: JSON.stringify(built), GITHUB_OUTPUT: join(folder, 'output') } });
    assert.equal(step('web', 'iac').status, 0);
    assert.equal(readFileSync(join(folder, HANDED_OVER, 'sonar-web/lcov.info'), 'utf8'), 'SF:web/src/a.ts\n');
    assert.match(readFileSync(join(folder, 'output'), 'utf8'), /^uncovered=web\/src\/main\.ts,.*,services\/garage\/\*\*,android\/\*\*\n$/);
    // SonarQube stops when one of these patterns finds nothing
    for (const place of ['target/classes', 'target/test-classes', 'compileDebugKotlin/classes']) assert.ok(existsSync(join(folder, HANDED_OVER, 'none', place)), place);
    const without = step('web', 'garage');
    assert.equal(without.status, 1);
    assert.match(without.stdout, /::error::.*: garage\n/);
  } finally { rmSync(folder, { recursive: true }); }
});

test('a setting may stand on several lines, and the report of the web client names files from the top', () => {
  assert.deepEqual(setting('# a=0\na=1,\\\n  2\nb=3\n', 'a'), ['1', '2']);
  assert.deepEqual(setting('b=3', 'a'), []);
  assert.equal(fromTheTop('TN:\nSF:src/a.ts\nDA:1,1\nSF:web/src/b.ts\n', 'web'), 'TN:\nSF:web/src/a.ts\nDA:1,1\nSF:web/src/b.ts\n');
});
