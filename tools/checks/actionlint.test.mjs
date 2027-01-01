import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actionlint, docker, fetchImage, judge, PLACES } from './actionlint.mjs';
import { unableReason } from './quick.mjs';

const FOUND = '.github/workflows/a.yml:12:9: shellcheck reported issue in this script: SC2086:info:1:6: Double quote to prevent globbing and word splitting [shellcheck]';
const run = (more) => judge({ status: 0, signal: null, stdout: '', stderr: '', ...more });
const couldNotRun = (result, reason) => {
  assert.equal(result.code, 2);
  assert.match(result.text, reason);
  assert.equal(unableReason(result.text), result.text.slice(0, 200), 'the quick check does not see that it could not run');
};

test('clean workflows pass, also when the image was downloaded first', () => {
  assert.equal(run({}).code, 0);
  assert.equal(run({ stderr: 'Unable to find image locally\nStatus: Downloaded newer image' }).code, 0);
});

test('a finding is a failure and is shown', () => {
  const result = run({ status: 1, stdout: `${FOUND}\n`, stderr: 'Unable to find image locally\n' });
  assert.deepEqual(result, { code: 1, text: FOUND });
  assert.equal(unableReason(result.text), null);
});

test('Docker that does not run ends with 1 too, but could not run', () => {
  couldNotRun(run({ status: 1, stderr: 'failed to connect to the docker API at unix:///tmp/none.sock; check if the daemon is running\n' }), /failed to connect to the docker API/);
});

test('an image that cannot be fetched could not run, with the reason and not the hint after it', () => {
  couldNotRun(run({ status: 125, stderr: "Unable to find image 'x' locally\ndocker: Error response from daemon: dial tcp: lookup registry: no such host\n\nRun 'docker run --help' for more information\n" }), /no such host$/);
});

test('docker is started from its fixed places, the first that has it', () => {
  const result = docker(['-p', '"started"'], ['/nonexistent/docker', process.execPath]);
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), 'started');
});

test('docker is not started from a folder where everybody can write on the runners of GitHub', () => {
  assert.deepEqual(PLACES.filter((p) => p.startsWith('/usr/local/bin/')), []);
});

test('without the program docker it could not run', () => {
  couldNotRun(judge(docker(['run'], ['/nonexistent/docker', '/none/docker'])), /not found as \/nonexistent\/docker or \/none\/docker/);
  couldNotRun(run({ status: null, stdout: null, stderr: null, error: new Error('spawnSync docker ENOENT') }), /spawnSync docker ENOENT/);
});

test('every other end could not run, also with text on stdout', () => {
  couldNotRun(run({ status: 3, stdout: FOUND, stderr: 'no project was found' }), /no project was found/);
  couldNotRun(run({ status: 1 }), /exit 1/);
  couldNotRun(run({ status: null, signal: 'SIGKILL' }), /SIGKILL/);
  couldNotRun(run({ status: 1, stdout: FOUND, error: new Error('spawnSync docker ENOBUFS') }), /ENOBUFS/);
});

const IMAGE = 'example/tool@sha256:85b7';
// The message of the job that was red because Docker Hub answered once with 502
const REFUSED = (status) => `docker: unknown: failed to copy: httpReadSeeker: failed open: unexpected status from GET request to https://registry-1.docker.io/v2/tufin/oasdiff/manifests/sha256:85b7: ${status}\n`;
const failed = (stderr) => ({ status: 1, stdout: '', stderr });
const THERE = { status: 0, stdout: 'sha256:85b7\n', stderr: '' };
const TOO_SLOW = { status: null, signal: 'SIGKILL', stdout: '', stderr: '', error: Object.assign(new Error('spawnSync docker ETIMEDOUT'), { code: 'ETIMEDOUT' }) };

/** Docker without the image, whose pulls end with these answers in turn, the last one again and again, and a clock that only counts. */
function registry(answers, { each = 0, run = { status: 0, stdout: '', stderr: '' } } = {}) {
  const seen = { calls: [], pauses: [], begun: [], limits: [] };
  let seconds = 1000;
  const start = (args, places, limit) => {
    seen.calls.push(args);
    if (args[0] === 'run') return run;
    if (args[0] === 'image') return failed(`Error response from daemon: No such image: ${args[2]}\n`);
    seen.begun.push(seconds - 1000);
    seen.limits.push(limit);
    seconds += each;
    return answers[Math.min(seen.begun.length, answers.length) - 1];
  };
  return { ...seen, start, time: { now: () => seconds, pause: (s) => { seen.pauses.push(s); seconds += s; } } };
}

for (const [name, answer] of Object.entries({
  502: failed(REFUSED('502 Bad Gateway')),
  429: failed(REFUSED('429 Too Many Requests')),
  toomanyrequests: failed('Error response from daemon: toomanyrequests: You have reached your pull rate limit.\n'),
  500: failed(REFUSED('500 Internal Server Error')),
  503: failed(REFUSED('503 Service Unavailable')),
  504: failed(REFUSED('504 Gateway Timeout')),
  'a timeout of the connection': failed('Error response from daemon: failed to do request: Head "https://10.255.255.1/v2/a/manifests/1": dial tcp 10.255.255.1:443: i/o timeout\n'),
  'a try that was stopped': TOO_SLOW,
  'no such host': failed('Error response from daemon: failed to do request: Head "https://registry-1.docker.io/v2/a": dial tcp: lookup registry-1.docker.io on 127.0.0.53:53: no such host\n'),
  'connection refused by the registry': failed('Error response from daemon: failed to do request: Head "https://localhost:9/v2/a": dial tcp [::1]:9: connect: connection refused\n'),
  'connection reset': failed('Error response from daemon: read tcp 10.0.0.1:5->10.0.0.2:443: read: connection reset by peer\n'),
  EOF: failed('Error response from daemon: Get "https://registry-1.docker.io/v2/": EOF\n'),
})) {
  test(`an image that comes at the second try is there: ${name}`, () => {
    const { calls, pauses, limits, start, time } = registry([answer, THERE]);
    assert.equal(fetchImage(IMAGE, start, time), null);
    assert.deepEqual(calls, [['image', 'inspect', IMAGE], ['pull', '-q', IMAGE], ['pull', '-q', IMAGE]]);
    assert.deepEqual(pauses, [5]);
    assert.deepEqual(limits, [60_000, 60_000]);
  });
}

test('an image that stays away is asked for 4 times, and a second call fails at once with the same reason', () => {
  const { calls, pauses, start, time } = registry([failed(REFUSED('502 Bad Gateway')), failed(REFUSED('503 Service Unavailable'))]);
  const reason = fetchImage(IMAGE, start, time);
  assert.match(reason, /^example\/tool@sha256:85b7 could not be fetched in 4 tries: docker: unknown: .*: 503 Service Unavailable$/);
  assert.deepEqual(pauses, [5, 10, 20]);
  assert.equal(calls.length, 5);
  assert.equal(fetchImage(IMAGE, start, time), reason);
  assert.equal(calls.length, 5);
  fetchImage('example/other', start, time);
  assert.ok(calls.length > 5, 'another image was not asked for');
});

test('no try begins later than 90 seconds after the first', () => {
  const slow = registry([TOO_SLOW], { each: 60 });
  assert.match(fetchImage(IMAGE, slow.start, slow.time), /in 2 tries: docker pull did not end within 60 seconds$/);
  assert.deepEqual(slow.begun, [0, 65]);
  const just = registry([TOO_SLOW], { each: 55 / 3 });
  fetchImage(IMAGE, just.start, just.time);
  assert.deepEqual(just.begun.map(Math.round), [0, 23, 52, 90]);
  const over = registry([TOO_SLOW], { each: 19 });
  fetchImage(IMAGE, over.start, over.time);
  assert.deepEqual(over.begun, [0, 24, 53]);
});

test('what waiting does not repair fails after one try, without a pause', () => {
  for (const [stderr, reason] of [
    ['Error response from daemon: failed to resolve reference "docker.io/a/b@sha256:502": docker.io/a/b@sha256:502: not found\n', /not found$/],
    ["Error response from daemon: pull access denied for a/b, repository does not exist or may require 'docker login'\n", /pull access denied for a\/b/],
    ['failed to connect to the docker API at unix:///none.sock; check if the daemon is running: dial unix /none.sock: connect: connection refused\n', /^failed to connect to the docker API/],
    ['Cannot connect to the Docker daemon at tcp://127.0.0.1:9. Is the docker daemon running?\n', /^Cannot connect to the Docker daemon/],
    ['something nobody has seen yet\n', /^something nobody has seen yet$/],
  ]) {
    const { begun, pauses, start, time } = registry([failed(stderr)]);
    assert.match(fetchImage(IMAGE, start, time), reason);
    assert.equal(begun.length, 1, stderr);
    assert.deepEqual(pauses, [], stderr);
  }
  const pauses = [];
  const nowhere = (args) => docker(args, ['/nonexistent/docker']);
  assert.match(fetchImage(IMAGE, nowhere, { now: () => 0, pause: (s) => pauses.push(s) }), /^docker does not start: not found as \/nonexistent\/docker$/);
  assert.deepEqual(pauses, []);
});

test('an image that is there is not pulled', () => {
  const calls = [];
  assert.equal(fetchImage(IMAGE, (args) => { calls.push(args[0]); return THERE; }), null);
  assert.deepEqual(calls, ['image']);
});

test('docker is stopped after its limit', () => {
  const run = docker(['-e', 'setTimeout(() => {}, 20000)'], [process.execPath], 200);
  assert.equal(run.error.code, 'ETIMEDOUT');
});

test('actionlint fetches its image with patience, and a finding starts it once', () => {
  const some = registry([failed(REFUSED('502 Bad Gateway')), THERE], { run: { status: 1, stdout: `${FOUND}\n`, stderr: '' } });
  assert.deepEqual(actionlint('/repository', some.start, some.time), { code: 1, text: FOUND });
  assert.deepEqual(some.calls.map(([name]) => name), ['image', 'pull', 'pull', 'run']);
  const none = registry([failed(REFUSED('502 Bad Gateway'))]);
  couldNotRun(actionlint('/repository', none.start, none.time), /^BROKEN actionlint could not run: rhysd\/actionlint@sha256:\S+ could not be fetched in 4 tries: /);
  assert.ok(!none.calls.some(([name]) => name === 'run'));
});
