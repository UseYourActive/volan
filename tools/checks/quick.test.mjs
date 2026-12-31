import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modulesOf, plan, planParts, problems, resultOf, unableReason } from './quick.mjs';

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
});

test('in a repository of the whole project each part runs in its folder, after the libraries it needs', () => {
  const [library, java, web] = ['<project/>', POM, null];
  const parts = [{ folder: 'commons', kind: 'library', pom: library }, { folder: 'test-data', kind: 'test-data', pom: library },
    { folder: 'services/orders', kind: 'business-service', pom: java }, { folder: 'web', kind: 'web', pom: web, scripts: { test: 'x' } },
    { folder: 'android', kind: 'android', gradle: true }];
  const ask = (...files) => planParts(files, parts, { ref: 'origin/main', pom: POM, tools: true }).map((p) => `${p.name}@${p.cwd ?? ''}`);
  assert.deepEqual(ask('services/orders/app/src/main/java/A.java'), [
    'rules@', 'commons: for the parts that use it@commons', 'test-data: for the parts that use it@test-data', 'services/orders: build and tests (app)@services/orders']);
  assert.deepEqual(ask('web/src/a.ts'), ['rules@', 'web: npm run test@web']);
  assert.deepEqual(ask('android/app/src/main/AndroidManifest.xml'), ['rules@', 'android: check and build@android']);
  assert.deepEqual(ask('tools/x.mjs'), ['rules@', 'tests of the tools@']);
  assert.deepEqual(ask('pom.xml'), ['rules@']);
  assert.deepEqual(ask(), []);
});
