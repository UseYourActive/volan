import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { argumentsFor, program, PROGRAMS, run } from './android-cli.mjs';

const GOOD = 'the program we know';
const PROGRAM = { 'made-up': { path: 'made_up/android-cli', sha256: createHash('sha256').update(GOOD).digest('hex') } };

/** A download that gives these answers one after the other (a text, a status or an error), and a program that only notes its start. */
function played(t, ...answers) {
  const folder = mkdtempSync(join(tmpdir(), 'android-cli-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  t.mock.method(console, 'error', () => {});
  const seen = { loaded: [], pauses: [], started: [] };
  const load = async (url) => {
    seen.loaded.push(url);
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return typeof answer === 'number' ? new Response('no', { status: answer }) : new Response(answer);
  };
  const start = (file, args, { env }) => {
    seen.started.push({ content: readFileSync(file, 'utf8'), args, home: env.ANDROID_USER_HOME });
    return { status: 0, signal: null };
  };
  return { ...seen, options: { folder, platform: 'made-up', programs: PROGRAM, load, start, pause: async (ms) => { seen.pauses.push(ms); } } };
}

test('the file with the known checksum is loaded once and started with the arguments', async (t) => {
  const { options, loaded, started } = played(t, GOOD);
  assert.equal(await run(['docs', 'search', 'two words'], options), 0);
  assert.equal(await run(['skills', 'list'], options), 0);
  assert.deepEqual(loaded, ['https://dl.google.com/android/cli/latest/made_up/android-cli']);
  const home = join(options.folder, 'home');
  assert.deepEqual(started, [
    { content: GOOD, args: ['--no-metrics', 'docs', 'search', 'two words'], home },
    { content: GOOD, args: ['--no-metrics', 'skills', 'list'], home },
  ]);
});

test('a file with another checksum is neither started nor kept', async (t) => {
  const { options, started } = played(t, 'a newer program');
  await assert.rejects(run(['docs', 'search', 'x'], options), /was not started: the publisher offers another file than version [\s\S]*Go on without it/);
  assert.deepEqual(started, []);
  assert.deepEqual(readdirSync(options.folder), []);
});

test('a kept file that was changed is not started but loaded again', async (t) => {
  const { options, loaded, started } = played(t, GOOD, GOOD);
  writeFileSync(await program(options), 'changed');
  await run(['docs', 'search', 'x'], options);
  assert.equal(loaded.length, 2);
  assert.equal(started[0].content, GOOD);
});

test('no call sends usage data, whatever the caller writes', () => {
  const wanted = ['--no-metrics', 'docs', 'search', 'x'];
  assert.deepEqual(argumentsFor(['docs', 'search', 'x']), wanted);
  assert.deepEqual(argumentsFor(['--no-metrics', 'docs', 'search', 'x']), wanted);
  assert.deepEqual(argumentsFor(['docs', 'search', 'x', '--no-metrics=false']), wanted);
  for (const args of [['docs', 'fetch', 'kb://a'], ['skills', 'list'], ['skills', 'find', 'x'], ['analyze', 'a.apk']]) {
    assert.deepEqual(argumentsFor(args), ['--no-metrics', ...args]);
  }
});

test('every other command is refused before anything is loaded', async (t) => {
  const { options, loaded, started } = played(t);
  const refused = ['auth', 'device', 'preview', 'studio', 'update', 'init', 'run', 'sdk', 'signals', 'emulator', 'help', '--sdk=x', '-V', 'toString'];
  for (const args of [...refused.map((c) => [c, 'login']), ['--no-metrics', 'auth', 'login'], ['--sdk=x', 'docs', 'search', 'x'], [],
    ['skills', 'add', 'edge-to-edge'], ['skills', 'remove', 'x'], ['skills', 'update'], ['skills'], ['docs', 'auth']]) {
    await assert.rejects(run(args, options), /^Error: Not passed on: /, args.join(' '));
  }
  assert.deepEqual([loaded, started], [[], []]);
});

test('a server that refuses for a moment is asked again, and a lost connection ends with a sentence', async (t) => {
  const patient = played(t, 429, new TypeError('fetch failed'), GOOD);
  assert.equal(await run(['skills', 'list'], patient.options), 0);
  assert.deepEqual(patient.pauses, [10_000, 30_000]);

  const lost = () => new TypeError('fetch failed', { cause: new Error('no way out') });
  const offline = played(t, lost(), lost(), lost());
  await assert.rejects(run(['skills', 'list'], offline.options), /no way out\nGo on without it/);
  assert.equal(offline.loaded.length, 3);

  const gone = played(t, 404);
  await assert.rejects(run(['skills', 'list'], gone.options), /answered 404/);
  assert.equal(gone.loaded.length, 1);
});

test('Linux and Windows have a file, and another system gets a sentence', async (t) => {
  assert.deepEqual(Object.keys(PROGRAMS), ['linux-x64', 'win32-x64']);
  for (const { sha256 } of Object.values(PROGRAMS)) assert.match(sha256, /^[0-9a-f]{64}$/);
  await assert.rejects(program({ ...played(t).options, platform: 'sunos-x64' }), /no known file of the Android command line for sunos-x64/);
});

test('the exit code of the program is the answer, and one that does not start says so', async (t) => {
  const { options } = played(t, GOOD);
  assert.equal(await run(['analyze', 'a.apk'], { ...options, start: () => ({ status: 2, signal: null }) }), 2);
  await assert.rejects(run(['analyze', 'a.apk'], { ...options, start: () => ({ status: null, error: new Error('EACCES') }) }), /does not start: EACCES/);
});
