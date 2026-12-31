import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missingApp, newest, release, versionCode } from './release.mjs';

const start = '# Changelog\n\nText.\n\n## [Unreleased]\n';
const two = `${start}\n- Soon\n\n## [0.2.0] - 2026-12-31\n\n### Added\n\n- Notes\n\n## [0.1.0] - 2026-12-30\n\n- First\n`;

test('the newest version counts, not what is unreleased', () => {
  assert.equal(newest(start), null);
  assert.deepEqual(newest(two), { version: '0.2.0', notes: '### Added\n\n- Notes' });
  assert.deepEqual(newest(two.replaceAll('\n', '\r\n')), newest(two));
});

test('a section that cannot be released is an error', () => {
  assert.throws(() => newest(`${start}\n## 0.2.0\n\n- Notes\n`), /not in the form/);
  assert.throws(() => newest(`${start}\n## [0.2.0] - 2026-12-31\n`), /empty/);
});

test('a version is released once, from the commit that brought it', () => {
  const calls = [];
  const run = (answer) => (args, input) => { calls.push([args, input]); if (args[0] === 'api' && answer) throw Object.assign(new Error('gh'), { stderr: `gh: ${answer}` }); return ''; };
  const input = { changelog: two, repository: 'o/r', commit: 'abc' };
  assert.equal(release({ ...input, run: run() }), 'v0.2.0 is already released');
  assert.equal(calls.length, 1);
  assert.equal(release({ ...input, run: run('Not Found (HTTP 404)') }), 'Released v0.2.0');
  const [args, notes] = calls.at(-1);
  assert.deepEqual(args.slice(0, 7), ['release', 'create', 'v0.2.0', '--repo', 'o/r', '--target', 'abc']);
  assert.match(notes, /Notes/);
  assert.throws(() => release({ ...input, run: run('Server Error (HTTP 502)') }), /gh/, 'no answer is not a no');
  assert.equal(release({ ...input, changelog: start, run }), 'No version yet');
});

test('a newer version has a higher number, and a part above 999 is refused before there is a tag', () => {
  assert.equal(versionCode('1.2.3'), 1002003);
  assert.ok(versionCode('0.10.0') > versionCode('0.9.9'));
  assert.equal(versionCode('999.999.999'), 999999999);
  for (const version of ['1.1000.0', '1.0.1000', '1000.0.0']) assert.throws(() => versionCode(version), /above 999/);
  assert.throws(() => versionCode('1.2'), /not a version/);
  const run = () => assert.fail('GitHub must not be asked');
  assert.throws(() => release({ changelog: '## [1.1000.0] - 2026-12-31\n\n- Notes\n', repository: 'o/r', commit: 'abc', run }), /above 999/);
});

test('an app is built only for a release that has none', () => {
  const having = (...names) => () => JSON.stringify({ assets: names.map((name) => ({ name })) });
  const input = { changelog: two, repository: 'o/r' };
  assert.deepEqual(missingApp({ ...input, run: having() }), { version: '0.2.0', code: 2000 });
  assert.deepEqual(missingApp({ ...input, run: having('volan-0.2.0.apk.sha256') }), { version: '0.2.0', code: 2000 });
  assert.equal(missingApp({ ...input, run: having('volan-0.2.0.apk', 'volan-0.2.0.apk.sha256') }), null);
  assert.equal(missingApp({ ...input, changelog: start, run: () => assert.fail('nothing to ask for') }), null);
});
