import assert from 'node:assert/strict';
import { test } from 'node:test';
import { languagesFor } from './languages.mjs';

const REPOSITORY = ['app/src/main/java/A.java', 'pom.xml', 'tools/ci/languages.mjs', '.github/workflows/checks.yml', 'README.md'];
const EVERY = ['java-kotlin', 'javascript-typescript', 'actions'];
const inPr = (...changed) => languagesFor('pull_request', changed, REPOSITORY);

test('a pull request is analysed in the languages it changes', () => {
  assert.deepEqual(inPr('app/src/test/java/ATest.java'), ['java-kotlin']);
  assert.deepEqual(inPr('app/pom.xml'), ['java-kotlin'], 'a new library can open a hole');
  assert.deepEqual(inPr('tools/a.mjs', '.github/workflows/checks.yml'), ['javascript-typescript', 'actions']);
  assert.deepEqual(inPr('docs/a.md', 'docs/pom.xml.md'), []);
});

test('main, the weekly run, an unknown difference and a change of the analysis look at everything', () => {
  for (const event of ['push', 'schedule', 'workflow_dispatch', undefined]) assert.deepEqual(languagesFor(event, ['README.md'], REPOSITORY), EVERY);
  assert.deepEqual(inPr(), EVERY);
  assert.deepEqual(inPr('.github/codeql/codeql-config.yml'), EVERY);
});

test('a language without files is never chosen, because CodeQL fails for it', () => {
  assert.deepEqual(languagesFor('push', [], ['tools/a.mjs']), ['javascript-typescript']);
  assert.deepEqual(languagesFor('pull_request', ['pom.xml'], ['pom.xml', 'tools/a.mjs']), []);
});
