import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { gradleTasks, modulesOf, outcomeOf, plan, planParts, problems, resultOf, unableReason } from './quick.mjs';

const POM = `<project><modules><module>api-management</module><module>app</module></modules>
<profiles><profile><id>outside</id><modules><module>system-test</module></modules></profile></profiles></project>`;
const names = (files, more = {}) => plan(files, { ref: 'origin/main', ...more }).map((p) => p.name);

test('reads the modules and the profiles that add more', () => {
  const { always, profiles } = modulesOf(POM);
  assert.deepEqual(always, ['api-management', 'app']);
  assert.deepEqual([...profiles], [['outside', ['system-test']]]);
});

test('runs only what the changed files need', () => {
  assert.deepEqual(names([]), []);
  assert.deepEqual(names(['README.md'], { pom: POM, scripts: { test: 'x' } }), ['rules']);
  assert.deepEqual(names(['app/src/main/java/A.java'], { pom: POM }), ['rules', 'build and tests (app)']);
  assert.deepEqual(names(['db-migration/common/V003.00__x.sql'], { pom: POM }), ['rules', 'build and tests (app)']);
  assert.deepEqual(names(['system-test/src/test/java/A.java'], { pom: POM }), ['rules', 'compile (system-test)']);
  assert.deepEqual(names(['pom.xml'], { pom: POM }), ['rules', 'build and tests (api-management, app)', 'compile (system-test)']);
  assert.deepEqual(names(['src/a.ts'], { scripts: { build: 'x', test: 'x', start: 'x' } }), ['rules', 'npm run test', 'npm run build']);
  assert.deepEqual(names(['tools/x.mjs'], { tools: true }), ['rules', 'tests of the tools']);
});

test('actionlint runs when something it reads changed, and only then', () => {
  const brings = (file) => [names([file], { tools: true }), planParts([file], [{ folder: 'web', kind: 'web', scripts: { test: 'x' } }], { tools: true }).map((p) => p.name)]
    .map((parts) => parts.includes('actionlint'));
  for (const file of ['.github/workflows/checks.yml', '.github/actions/agent/action.yml', '.github/actionlint.yaml', '.github/actionlint.yml', 'tools/checks/actionlint.mjs']) {
    assert.deepEqual(brings(file), [true, true], file);
  }
  for (const file of ['README.md', '.github/dependabot.yml', 'web/src/a.ts', 'tools/checks/actionlint.test.mjs', 'docs/.github/workflows/a.yml']) {
    assert.deepEqual(brings(file), [false, false], file);
  }
  assert.deepEqual(names(['.github/workflows/checks.yml']), ['rules']);
});

test('a finding of actionlint is a failure, also when its message quotes words of an outage', () => {
  const [part] = plan(['.github/workflows/a.yml'], { tools: true }).filter((p) => p.name === 'actionlint');
  assert.equal(outcomeOf(part, 1, '.github/workflows/a.yml:5:14: label "status code: 403" is unknown [runner-label]').state, 'failed');
  assert.equal(outcomeOf(part, 2, 'BROKEN actionlint could not run: no such host').state, 'unable');
  assert.equal(outcomeOf(part, 0, '').state, 'passed');
  assert.equal(outcomeOf({ name: 'build' }, 1, 'Could not transfer artifact x').state, 'unable');
  assert.equal(outcomeOf({ name: 'build' }, null, 'Error: spawn mvn ENOENT').state, 'unable');
});

test('a part that could not run is not a failure, and never a pass', () => {
  assert.equal(unableReason('[ERROR] a\n[ERROR] Could not transfer artifact x from github: status code: 401'), 'Could not transfer artifact x from github: status code: 401');
  assert.equal(unableReason('Error: spawn mvn ENOENT'), 'Error: spawn mvn ENOENT');
  assert.match(unableReason("> Could not GET 'https://dl.google.com/a.pom'"), /Could not GET/);
  assert.equal(unableReason('expected 1 but was 2'), null);
  const stamp = { commit: 'c', tree: 't' };
  assert.equal(resultOf([{ name: 'a', state: 'passed' }], stamp).state, 'passed');
  assert.equal(resultOf([{ name: 'a', state: 'passed' }, { name: 'b', state: 'unable', reason: 'no network' }], stamp).reason, 'b: no network');
  assert.equal(resultOf([{ name: 'a', state: 'failed' }, { name: 'b', state: 'unable', reason: 'x' }], stamp).state, 'failed');
});

test('shows the lines that say what is wrong', () => {
  assert.deepEqual(problems('[INFO] x\n[ERROR] A.java:[3,4] broken\n[ERROR] -> [Help 1]\n    at a.b'), ['[ERROR] A.java:[3,4] broken']);
  assert.deepEqual(problems('> Task :app:lintDebug FAILED\n/r/strings.xml:4: Error: unused [UnusedResources]\nMainActivityTest > itStarts FAILED'),
    ['/r/strings.xml:4: Error: unused [UnusedResources]', 'MainActivityTest > itStarts FAILED']);
  assert.deepEqual(problems('one\ntwo'), ['one', 'two']);
  const findings = Array.from({ length: 15 }, (_, i) => `.github/workflows/a.${i % 2 ? 'yml' : 'yaml'}:${i + 1}:9: SC2086`);
  assert.deepEqual(problems(findings.join('\n')), findings);
});

test('in a repository of the whole project each part runs in its folder, after the libraries it needs', () => {
  const [library, java, web] = ['<project/>', POM, null];
  const parts = [{ folder: 'commons', kind: 'library', pom: library }, { folder: 'test-data', kind: 'test-data', pom: library },
    { folder: 'services/orders', kind: 'business-service', pom: java }, { folder: 'web', kind: 'web', pom: web, scripts: { test: 'x' } },
    { folder: 'android', kind: 'android', gradle: ['check'] }];
  const ask = (...files) => planParts(files, parts, { ref: 'origin/main', pom: POM, tools: true }).map((p) => `${p.name}@${p.cwd ?? ''}`);
  assert.deepEqual(ask('services/orders/app/src/main/java/A.java'), [
    'rules@', 'commons: for the parts that use it@commons', 'test-data: for the parts that use it@test-data', 'services/orders: build and tests (app)@services/orders']);
  assert.deepEqual(ask('web/src/a.ts'), ['rules@', 'web: npm run test@web']);
  assert.deepEqual(ask('android/app/src/main/AndroidManifest.xml'), ['rules@', 'android: check and build@android']);
  assert.deepEqual(ask('android/README.md'), ['rules@']);
  assert.deepEqual(ask('tools/x.mjs'), ['rules@', 'tests of the tools@']);
  assert.deepEqual(ask('pom.xml'), ['rules@']);
  assert.deepEqual(ask(), []);
});

test('an Android app is also put together, and nothing starts without the wrapper', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gradle-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.equal(gradleTasks(dir), null);
  writeFileSync(join(dir, 'gradlew'), '');
  assert.deepEqual(gradleTasks(dir), ['check']);
  mkdirSync(join(dir, 'app/src/main'), { recursive: true });
  writeFileSync(join(dir, 'app/src/main/AndroidManifest.xml'), '<manifest/>');
  assert.deepEqual(gradleTasks(dir), ['check', 'assembleDebug']);
});
