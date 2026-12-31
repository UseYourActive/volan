import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { partsFor } from './changed-parts.mjs';

const part = (short, kind, folder = short) => ({ name: `my-shop-${short}`, kind, folder });
const parts = [part('documentation', 'documentation', ''), part('devtools', 'devtools', ''), part('commons', 'library'), part('test-data-generator', 'test-data'),
  part('orders', 'business-service', 'services/orders'), part('prices', 'business-service', 'services/prices'), part('web', 'web'), part('android', 'android')];
const ask = (...files) => partsFor(files, parts);

test('a change builds its part, and whoever is built from it', () => {
  assert.deepEqual(ask('services/orders/pom.xml'), ['orders']);
  assert.deepEqual(ask('web/src/a.ts', 'services/prices/a'), ['prices', 'web']);
  assert.deepEqual(ask('test-data-generator/pom.xml'), ['test-data-generator', 'orders', 'prices']);
  assert.deepEqual(ask('commons/core/pom.xml'), ['commons', 'test-data-generator', 'orders', 'prices']);
  assert.deepEqual(ask(), []);
});

test('what every build with Maven uses builds all Java parts and the tools', () => {
  const java = ['devtools', 'commons', 'test-data-generator', 'orders', 'prices'];
  assert.deepEqual(ask('.mvn/maven.config'), java);
  assert.deepEqual(ask('pom.xml'), java);
});

test('the app is built only for its own files and its pipeline', () => {
  assert.deepEqual(ask('android/app/src/main/AndroidManifest.xml'), ['android']);
  assert.deepEqual(ask('web/src/a.ts'), ['web']);
  assert.deepEqual(ask('.github/workflows/build-android.yml'), ['devtools', 'android']);
});

test('the played sign-in is also tried where gitops uses it', () => {
  const file = 'web/localdeployment/stand-ins/login.mjs';
  assert.ok(readFileSync(file, 'utf8'));
  assert.deepEqual(partsFor([file], [...parts, part('gitops', 'gitops')]), ['web', 'gitops']);
});

test('other colours of the web client are compared with those of the app', () => {
  const file = 'web/src/theme-colours.json';
  assert.ok(readFileSync(file, 'utf8'));
  assert.deepEqual(ask(file), ['web', 'android']);
});

test('the top is the site or the tools, a pipeline belongs to its part, and what all pipelines use builds all', () => {
  assert.deepEqual(ask('docs/index.md'), ['documentation']);
  assert.deepEqual(ask('tools/orchestrator/run.mjs'), ['devtools']);
  assert.deepEqual(ask('.github/workflows/build-orders.yml'), ['devtools', 'orders']);
  assert.equal(ask('tools/ci/mutation.mjs').length, parts.length);
});

test('a document in the folder of a part also builds the documentation, which draws its diagrams', () => {
  assert.deepEqual(ask('web/docs/architecture.md'), ['documentation', 'web']);
  assert.deepEqual(ask('services/orders/docs/architecture.md'), ['documentation', 'orders']);
  assert.deepEqual(ask('web/docs/picture.svg'), ['web']);
});

test('every part of this project has a build that the checks wait for', () => {
  const [{ name, parts: real }] = JSON.parse(readFileSync('agents/repositories.json', 'utf8')).repositories;
  const checks = readFileSync('.github/workflows/checks.yml', 'utf8');
  const needs = /^ {2}ci-ok:[\s\S]*?needs: \[([^\]]+)\]/m.exec(checks)[1].split(', ');
  for (const p of real) {
    const short = p.name.slice(name.length + 1);
    assert.ok(needs.includes(`build-${short}`), short);
    assert.match(checks, new RegExp(`uses: \\./\\.github/workflows/build-${short}\\.yml`));
  }
});
