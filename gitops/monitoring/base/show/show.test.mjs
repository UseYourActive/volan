import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { alarm, dashboard, has, sqlOf, template } from './show.mjs';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));

test('every alarm says why it rings and what to look at first', () => {
  const alarms = read('alarms.json');
  assert.equal(new Set(alarms.map((a) => a.name)).size, alarms.length);
  for (const a of alarms) {
    assert.match(a.name, /^[a-z]+(-[a-z]+)*$/); // OpenObserve takes no spaces
    assert.ok(a.why.length > 20 && a.step.length > 40, a.name);
    assert.ok(a.sql.includes(`FROM "${a.stream}"`), `${a.name}: the question is about another stream`);
    assert.match(a.sql, /^SELECT service_name, .* AS n /, `${a.name}: the ticket needs service_name and n`);
    assert.equal(alarm(a).context_attributes.step, a.step);
  }
});

test('the message has the form that the workflow "Alarm" takes', () => {
  assert.deepEqual(Object.keys(JSON.parse(template('prod').body).inputs), ['name', 'environment', 'service', 'text', 'step']);
});

test('panels stand next to each other in pairs', () => {
  for (const d of read('dashboards.json')) {
    const { panels } = dashboard(d).tabs[0];
    assert.equal(new Set(panels.map((p) => `${p.layout.x}/${p.layout.y}`)).size, panels.length);
  }
  assert.match(sqlOf({ by: 'a', value: 'count(*)', where: 'x = 1' }), /FROM "default" WHERE x = 1 GROUP BY/);
});

test('it also starts when its file is a link, as in Kubernetes', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'show-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  try { symlinkSync(fileURLToPath(new URL('.', import.meta.url)), join(dir, 'show'), 'junction'); } catch { return t.skip('no links here'); }
  const { status, stderr } = spawnSync(process.execPath, [join(dir, 'show', 'show.mjs')], { encoding: 'utf8', env: { TICKETS_URL: 'https://example.com' } });
  assert.equal(status, 1);
  assert.match(stderr, /The secret "alarms"/);
});

test('only a real difference is a change', () => {
  assert.ok(has({ a: 1, theirs: 2, list: [{ b: 1, c: 2 }] }, { a: 1, list: [{ b: 1 }] }));
  assert.ok(has({}, { a: null }));
  assert.ok(!has({ list: [1, 2] }, { list: [1] }));
  assert.ok(!has({ a: { b: 1 } }, { a: { b: 2 } }));
});
