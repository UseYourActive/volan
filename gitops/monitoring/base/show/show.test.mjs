import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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

/** What an alarm says when these values were measured. OpenObserve reads another dialect, but these questions are plain SQL. */
const ringing = (name) => {
  const { sql, stream } = read('alarms.json').find((a) => a.name === name);
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE "${stream}" (service_name TEXT, value REAL)`);
  return (...values) => {
    db.exec(`DELETE FROM "${stream}"`);
    for (const value of values) db.prepare(`INSERT INTO "${stream}" VALUES ('garage', ?)`).run(value);
    return db.prepare(sql).all().map((row) => ({ ...row }));
  };
};

test('missing reminders ring after two hours, and not while one copy of the service makes them', () => {
  const ringsFor = ringing('reminders-are-not-made');
  assert.deepEqual(ringsFor(7100, 7200), []);
  assert.deepEqual(ringsFor(7201, 7231), [{ service_name: 'garage', n: 7201 }]);
  assert.deepEqual(ringsFor(9000, 12), []); // the other copy, or the first value after the laptop slept
});

test('phones that are not woken ring after an hour, and not when a message went through since', () => {
  const ringsFor = ringing('phones-are-not-woken');
  assert.deepEqual(ringsFor(3570, 3600), []);
  assert.deepEqual(ringsFor(3601, 3631), [{ service_name: 'garage', n: 3601 }]);
  assert.deepEqual(ringsFor(5000, 0), []);
  assert.deepEqual(ringsFor(), []); // Google is not set up, so nothing is measured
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
