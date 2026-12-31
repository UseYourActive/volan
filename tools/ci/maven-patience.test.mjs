// Runs the real Maven with our .mvn/maven.config against a small server on this computer, never against Maven Central.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const SETTINGS = '.mvn/maven.config';
const PARENT = '/made/up/parent/1/parent-1.pom';
const pom = (inside) => `<project xmlns="http://maven.apache.org/POM/4.0.0"><modelVersion>4.0.0</modelVersion>${inside}<packaging>pom</packaging></project>`;
const root = mkdtempSync(join(tmpdir(), 'maven-patience-'));
after(() => rmSync(root, { recursive: true, force: true }));

/** Builds a project whose parent has to be downloaded, two folders below our settings as services/garage is. */
async function build(name, answers) {
  const top = join(root, name);
  const project = join(top, 'services', 'some');
  mkdirSync(project, { recursive: true });
  cpSync(SETTINGS, join(top, SETTINGS));
  writeFileSync(join(project, 'pom.xml'), pom('<parent><groupId>made.up</groupId><artifactId>parent</artifactId><version>1</version><relativePath/></parent><artifactId>some</artifactId>'));
  let requests = 0;
  const server = createServer((request, response) => {
    // Maven also asks for the checksum of a file it got; there is none
    const status = request.url === PARENT ? answers(++requests) : 404;
    response.writeHead(status).end(status === 200 ? pom('<groupId>made.up</groupId><artifactId>parent</artifactId><version>1</version>') : '');
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  try {
    const settings = join(top, 'settings.xml');
    writeFileSync(settings, `<settings><mirrors><mirror><id>here</id><mirrorOf>*</mirrorOf><url>http://127.0.0.1:${server.address().port}</url></mirror></mirrors></settings>`);
    // Only the pauses are shorter than in a real build: 20 ms, growing by 20 ms
    const args = ['-B', '-ntp', '-s', settings, `-Dmaven.repo.local=${join(top, 'repository')}`, '-Daether.connector.http.retryHandler.interval=20', 'validate'];
    const { MAVEN_ARGS, MAVEN_OPTS, MAVEN_BASEDIR, ...env } = process.env;
    const windows = process.platform === 'win32'; // there mvn is a script, which only a shell can start
    const child = spawn('mvn', windows ? args.map((a) => `"${a}"`) : args, { cwd: project, env, shell: windows, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (d) => { output += d; });
    child.stderr.on('data', (d) => { output += d; });
    const status = await new Promise((done, failed) => child.on('error', failed).on('close', done));
    return { status, output, requests };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

for (const code of [429, 500, 502, 503, 504]) {
  test(`a server that always answers ${code} is asked 7 times, then Maven fails and names the code`, async () => {
    const { status, output, requests } = await build(`always-${code}`, () => code);
    assert.equal(requests, 7, output);
    assert.notEqual(status, 0, output);
    assert.match(output, new RegExp(`status code: ${code}\\b`));
  });
}

test('a file that comes after four refusals does not make Maven fail', async () => {
  const { status, output, requests } = await build('four-refusals', (request) => (request <= 4 ? 429 : 200));
  assert.equal(requests, 5, output);
  assert.equal(status, 0, output);
});

test('a file that does not exist is asked for once', async () => {
  const { status, output, requests } = await build('missing', () => 404);
  assert.equal(requests, 1, output);
  assert.notEqual(status, 0, output);
});

test('the pause keeps its default of 5 seconds, growing by 5 each time', () => {
  assert.doesNotMatch(readFileSync(SETTINGS, 'utf8'), /retryHandler\.interval/);
});
