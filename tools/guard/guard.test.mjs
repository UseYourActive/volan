import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guard, jobs, needed, RELEVANT } from './guard.mjs';

const change = (path, before, after, extra = {}) => [{ path, before, after, ...extra }];
const CI = 'on: push\njobs:\n  build:\n    steps: []\n  ci-ok:\n    needs: [build]\n    steps: []\n';
const PIPELINE = '.github/workflows/checks.yml';

test('accepts ordinary changes', () => {
  assert.deepEqual(guard(change('src/main/java/A.java', 'a', 'b')), []);
  assert.deepEqual(guard(change('app/pom.xml', '<x.minimum>0.90</x.minimum>', '<x.minimum>0.95</x.minimum>')), []);
  assert.deepEqual(guard(change(PIPELINE, CI, CI.replace('  ci-ok', '  docs:\n    steps: []\n  ci-ok').replace('[build]', '[build, docs]'))), []);
  assert.deepEqual(guard(change('.github/workflows/new.yml', null, CI)), []);
});

test('rejects lower or missing thresholds', () => {
  assert.equal(guard(change('app/pom.xml', '<x.minimum>0.90</x.minimum>', '<x.minimum>0.5</x.minimum>')).length, 1);
  assert.equal(guard(change('app/pom.xml', '<mutationThreshold>80</mutationThreshold>', '')).length, 1);
});

test('rejects removed and skipped tests, accepts moved ones', () => {
  const two = '@Test void a(){}\n@Test void b(){}';
  assert.equal(guard(change('a/src/test/java/T.java', two, null)).length, 1);
  assert.equal(guard(change('a/src/test/java/T.java', two, `@Disabled ${two}`)).length, 1);
  assert.equal(guard(change('f/x.spec.ts', "it('a', f)", "it.only('a', f)\nit('b', f)")).length, 1);
  assert.equal(guard(change('f/x.spec.ts', "it('a', f)", "it('a', f)\nxit('b', f)")).length, 1);
  assert.deepEqual(guard([...change('a/src/test/java/T.java', two, null), ...change('b/src/test/java/T.java', null, two)]), []);
});

test('watches the tests of the Android app, in Kotlin', () => {
  const two = '@Test fun a() {}\n@Test fun b() {}';
  for (const path of ['android/app/src/test/kotlin/com/volan/app/ATest.kt', 'android/app/src/androidTest/kotlin/com/volan/app/ATest.kt']) {
    assert.match(path, RELEVANT);
    assert.equal(guard(change(path, two, null)).length, 1);
    assert.equal(guard(change(path, two, '@Test fun a() {}')).length, 1);
    assert.equal(guard(change(path, two, '@Ignore ' + two)).length, 1);
    assert.deepEqual(guard(change(path, two, two + '\n@Test fun c() {}')), []);
  }
});

test('rejects weaker pipelines, in any workflow', () => {
  assert.match(guard(change(PIPELINE, CI, CI.replace('  build:', '  other:')))[0], /job "build" is removed/);
  assert.match(guard(change(PIPELINE, CI, CI.replace('[build]', '[]')))[0], /ci-ok no longer waits for "build"/);
  assert.equal(guard(change('.github/workflows/build.yml', CI, `${CI}    continue-on-error: true\n`)).length, 1);
  assert.equal(guard(change('.github/workflows/build.yml', CI, null)).length, 2);
  assert.equal(guard(change('.github/workflows/x.yml', CI, CI, { oldPath: PIPELINE })).length, 2);
});

test('protects itself, and every file it judges is fetched', () => {
  for (const path of ['tools/guard/guard.mjs', '.github/workflows/gate-guard.yml', PIPELINE, 'app/pom.xml', 'a/src/test/java/T.java', 'src/a.spec.ts', 'tools/a.test.mjs']) assert.match(path, RELEVANT);
  assert.equal(guard(change('tools/guard/guard.mjs', 'a', 'b')).length, 1);
  assert.equal(guard(change('.github/workflows/gate-guard.yml', 'a', null)).length, 1);
});

test('reads job ids and what ci-ok waits for', () => {
  assert.deepEqual(jobs(CI), ['build', 'ci-ok']);
  assert.deepEqual(needed(CI), ['build']);
});
