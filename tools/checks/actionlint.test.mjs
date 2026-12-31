import assert from 'node:assert/strict';
import { test } from 'node:test';
import { docker, judge, PLACES } from './actionlint.mjs';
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
