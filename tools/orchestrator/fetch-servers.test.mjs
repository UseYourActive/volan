import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fetchServers, PATIENCE_MS } from './fetch-servers.mjs';

const program = 'the program';
const known = { one: { file: { url: 'https://example.org/1.0.0/one.jar', sha256: createHash('sha256').update(program).digest('hex') } }, other: {} };
const other = { command: 'npx', args: ['-y', 'other@1.0.0'] };
const servers = { one: { command: 'java', args: ['-jar', '{file}'] }, other };

/** Fetches with these answers, one after the other; the last one stays. */
async function withAnswers(t, answers, options = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'servers-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  let tries = 0;
  const fetcher = async (url, { signal }) => answers[Math.min(tries++, answers.length - 1)](signal);
  return { ...(await fetchServers(servers, folder, { known, fetcher, pause: 1, ...options })), folder, tries };
}
const answer = (status, text = '') => () => new Response(text, { status });

test('a tool that is one file is fetched and started from there, also after a refusal', async (t) => {
  const { servers: ready, warnings, folder, tries } = await withAnswers(t, [answer(429), answer(200, program)]);
  const path = join(folder, 'one.jar');
  assert.deepEqual(ready, { one: { command: 'java', args: ['-jar', path] }, other });
  assert.equal(readFileSync(path, 'utf8'), program);
  assert.deepEqual([warnings, tries], [[], 2]);
});

test('without its file, or with another one, the run goes on without the tool and says so', async (t) => {
  for (const [wrong, reason] of [[answer(404), /answer 404/], [answer(200, 'something else'), /SHA-256/]]) {
    const { servers: ready, warnings, tries } = await withAnswers(t, [wrong]);
    assert.deepEqual(ready, { other });
    assert.match(warnings.join(), reason);
    assert.equal(tries, 1);
  }
});

test('a download that hangs or is refused again and again ends in time', async (t) => {
  assert.ok(PATIENCE_MS <= 15_000, 'the start of a run may take at most 20 seconds longer');
  const hangs = (signal) => new Promise((_, reject) => { signal.addEventListener('abort', () => reject(signal.reason)); });
  for (const slow of [hangs, answer(503)]) {
    // The timer keeps the test alive: the one of the signal does not
    const alive = setTimeout(() => {}, 10_000);
    const { servers: ready, warnings } = await withAnswers(t, [slow], { patience: 50 });
    clearTimeout(alive);
    assert.deepEqual(ready, { other });
    assert.equal(warnings.length, 1);
  }
});

test('the workflow gives the servers in and gets only the list back; one without a file stays as it is', () => {
  const input = JSON.stringify({ mcpServers: { other } });
  const { status, stdout } = spawnSync(process.execPath, ['tools/orchestrator/fetch-servers.mjs'], { input, encoding: 'utf8' });
  assert.equal(status, 0);
  assert.deepEqual(JSON.parse(stdout), { mcpServers: { other } });
});
