import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { contentOf, crashesIn, googleServices, gradleArguments, reversed, waitUntilReady, wrongWith } from './emulator.mjs';
import { play } from './played-volan.mjs';

/** A clock that moves only while somebody waits. */
function played({ readyAfter = Infinity, endsAfter = Infinity }) {
  let time = 0;
  return {
    limitMs: 240_000,
    now: () => time,
    pause: async () => { time += 1000; },
    ready: () => time >= readyAfter,
    ended: () => (time >= endsAfter ? 'exit 1' : null),
  };
}

test('the wait ends when the phone is ready', async () => {
  assert.equal(await waitUntilReady(played({ readyAfter: 30_000 })), 30);
  assert.equal(await waitUntilReady(played({ readyAfter: 239_000 })), 239);
});

test('an emulator that does not start ends the wait with a sentence', async () => {
  await assert.rejects(waitUntilReady(played({ readyAfter: 240_000 })), { message: 'The emulator did not start within 4 minutes.' });
});

test('an emulator that falls over is not waited for', async () => {
  const phone = played({ endsAfter: 5000 });
  await assert.rejects(waitUntilReady(phone), { message: 'The emulator ended before the phone was ready (exit 1).' });
  assert.equal(phone.now(), 5000);
});

test('the services of Google are found among the packages, and no answer is no good answer', () => {
  assert.deepEqual(googleServices('package:android\r\npackage:com.android.settings\n'), { count: 2, found: [] });
  assert.deepEqual(googleServices('package:android\npackage:com.google.android.gms\npackage:com.google.android.gms.supervision').found,
    ['com.google.android.gms', 'com.google.android.gms.supervision']);
  assert.throws(() => googleServices(''), /named no packages/);
});

test('a run is good only when a test passed and nothing failed, whatever Gradle says', () => {
  const passed = { name: 'starts', status: 'passed', message: '' };
  assert.equal(wrongWith({ tests: [passed], problems: [] }), null);
  assert.match(wrongWith({ tests: [], problems: [] }), /No test ran/);
  assert.match(wrongWith({ tests: [{ ...passed, status: 'skipped' }], problems: [] }), /No test ran/);
  assert.match(wrongWith({ tests: [passed, { name: 'testRunFailed', status: 'failed', message: 'Process crashed' }], problems: [] }), /testRunFailed: Process crashed/);
  assert.match(wrongWith({ tests: [passed], problems: ['a.xml ends early'] }), /ends early/);
});

test('from the log of the phone only the crash is shown', () => {
  const crash = '12-31 04:03:03.719  4035  4035 E AndroidRuntime: Caused by: java.lang.IllegalStateException: no';
  assert.deepEqual(crashesIn(`12-31 04:03:03.000  1  1 I ActivityManager: Start\n${crash}\n12-31 04:03:04.000  1  1 I AndroidRuntime: VM exiting`), [crash]);
});

test('what the emulator said last is read through the file it writes to', () => {
  const folder = mkdtempSync(join(tmpdir(), 'emulator-'));
  const file = openSync(join(folder, 'said.txt'), 'a+');
  try {
    assert.equal(contentOf(file), '');
    spawnSync(process.execPath, ['-e', 'console.log("first"); console.error("last")'], { stdio: ['ignore', file, file] });
    assert.equal(contentOf(file), 'first\nlast\n');
  } finally {
    closeSync(file);
    rmSync(folder, { recursive: true });
  }
});

test('Gradle works offline only when it is asked to', () => {
  assert.deepEqual(gradleArguments(), ['--console=plain', 'connectedShrunkAndroidTest']);
  assert.deepEqual(gradleArguments(['--offline']), ['--console=plain', '--offline', 'connectedShrunkAndroidTest']);
  assert.throws(() => gradleArguments(['--ofline']), /Unknown: --ofline/);
});

test('the phone reaches the played Volan under the addresses of the laptop', async () => {
  const { ports: [volan, signIn], stop } = await play([0, 0]);
  try {
    assert.deepEqual(reversed([volan, signIn]), [['reverse', 'tcp:8000', `tcp:${volan}`], ['reverse', 'tcp:8004', `tcp:${signIn}`]]);
    const settings = await (await fetch(`http://127.0.0.1:${volan}/app/config.json`)).json();
    assert.equal(settings.signIn.authority, 'http://127.0.0.1:8004');
    assert.equal((await fetch(`http://127.0.0.1:${volan}/`)).status, 404);
    const addresses = await (await fetch(`http://127.0.0.1:${signIn}/.well-known/openid-configuration`)).json();
    assert.equal(addresses.token_endpoint, 'http://127.0.0.1:8004/token');
  } finally {
    await stop();
  }
});
