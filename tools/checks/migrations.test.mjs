// What squawk refuses in a new script. The rules of our own are in checks.test.mjs. These tests start the real squawk,
// so they need Docker, as the check itself does.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { docker } from './actionlint.mjs';
import { check, squawk } from './migrations.mjs';

const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const git = (dir, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: dir, stdio: 'ignore' });
const COMMON = 'db-migration/common';

function write(dir, scripts) {
  for (const [name, sql] of Object.entries(scripts)) {
    const file = join(dir, name.includes('/') ? name : `${COMMON}/${name}`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `-- a made-up reason\n${sql}\n`);
  }
}

/** A repository whose main has a table t_car, and a branch with these scripts more. */
function branch(scripts) {
  const dir = mkdtempSync(join(tmpdir(), 'migrations-'));
  made.push(dir);
  git(dir, 'init', '-q', '-b', 'main');
  // Squawk would refuse the second one, but it is merged
  write(dir, { 'V001.00__car.sql': 'CREATE TABLE IF NOT EXISTS t_car (id BIGINT);', 'V002.00__gone.sql': 'DROP TABLE IF EXISTS t_gone;' });
  git(dir, 'add', '.');
  git(dir, 'commit', '-qm', 'one');
  git(dir, 'switch', '-qc', 'change');
  write(dir, scripts);
  return dir;
}
const found = (scripts, options) => check(branch(scripts), { base: 'main', ...options }).problems.map((p) => `${p.file.slice(COMMON.length + 1)}:${p.line ?? 1} ${p.text}`);

const INDEX = 'CREATE INDEX IF NOT EXISTS idx_car ON t_car (id);';
const DROP = 'DROP TABLE IF EXISTS t_car;';

test('an index on a table that exists needs CONCURRENTLY, one on a table of the same script does not', () => {
  const problems = found({
    'V003.00__refused.sql': INDEX,
    'V004.00__concurrently.sql': 'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_car ON t_car (id);',
    'V005.00__same.sql': 'CREATE TABLE IF NOT EXISTS t_trip (id BIGINT);\nCREATE INDEX IF NOT EXISTS idx_trip ON t_trip (id);',
  });
  assert.equal(problems.length, 1, problems.join('\n'));
  assert.match(problems[0], /^V003\.00__refused\.sql:2 require-concurrent-index-creation: /);
});

test('DROP TABLE is refused, and passes with a comment that names the rule and a reason', () => {
  const problems = found({
    'V003.00__refused.sql': DROP,
    'V004.00__reason.sql': `-- squawk-ignore ban-drop-table -- no version reads it since May, and it is empty\n${DROP}`,
    'V005.00__other.sql': `-- squawk-ignore ban-drop-column -- a reason for something else\n${DROP}`,
  });
  assert.equal(problems.length, 2, problems.join('\n'));
  assert.match(problems[0], /^V003\.00__refused\.sql:2 ban-drop-table: /);
  assert.match(problems[1], /^V005\.00__other\.sql:3 ban-drop-table: /);
});

test('an exception without a reason, or for a whole script, is refused', () => {
  const nothing = () => ({ status: 0, stdout: '[]' });
  for (const comment of ['-- squawk-ignore ban-drop-table', '-- squawk-ignore ban-drop-table -- why', '--squawk-ignore ban-drop-table', '-- squawk-ignore',
    '/* squawk-ignore ban-drop-table */', '-- squawk-ignore-file', '-- squawk-ignore-file ban-drop-table -- a longer reason', '-- squawk-disable-assume-in-transaction']) {
    const problems = found({ 'V003.00__a.sql': `${comment}\n${DROP}` }, { start: nothing });
    assert.equal(problems.length, 1, comment);
    assert.match(problems[0], /^V003\.00__a\.sql:2 an exception is written/);
  }
});

test('only new scripts are looked at, committed or not and at any depth, and nothing starts without one', () => {
  const seen = [];
  const asked = [];
  const start = (args) => {
    asked.push(args[0]);
    if (args[0] === 'run') seen.push(args.filter((a) => a.endsWith('.sql')));
    return { status: 0, stdout: '[]' };
  };
  const dir = branch({ 'V003.00__a.sql': 'SELECT 1;', [`${COMMON}/deeper/V004.00__b.sql`]: 'SELECT 1;', 'db-migration/callbacks/afterConnect.sql': "SET lock_timeout = '5s';" });
  git(dir, 'add', `${COMMON}/V003.00__a.sql`);
  git(dir, 'commit', '-qm', 'two');
  assert.deepEqual(check(dir, { base: 'main', start }).problems, []);
  assert.deepEqual(seen, [[`${COMMON}/V003.00__a.sql`, `${COMMON}/deeper/V004.00__b.sql`]]);
  check(dir, { start });
  check(branch({}), { base: 'main', start });
  assert.equal(seen.length, 1);
  assert.deepEqual(asked, ['image', 'run'], 'asked for an image without a new script');
});

test('squawk that does not run to its end is never a pass', () => {
  const scripts = [`${COMMON}/V003.00__a.sql`];
  const ends = (run, reason) => assert.throws(() => squawk('.', scripts, (args) => ({ status: 0, signal: null, stdout: '', stderr: '', ...(args[0] === 'run' ? run : {}) })), reason);
  assert.throws(() => squawk('.', scripts, (args) => docker(args, ['/nonexistent/docker'])), /squawk: docker does not start: not found as \/nonexistent\/docker/);
  ends({}, /exit 0/);
  ends({ status: 1, stderr: 'failed to connect to the docker API\n' }, /failed to connect to the docker API/);
  ends({ status: 1, stdout: '[]' }, /exit 1/);
  ends({ status: 0, stdout: '[{"file":"a"}]' }, /exit 0/);
  ends({ status: null, signal: 'SIGKILL', stdout: null, stderr: null }, /SIGKILL/);
  ends({ status: 125, stderr: "docker: no such host\n\nRun 'docker run --help' for more information\n" }, /no such host$/);
});

test('the image of squawk is fetched with patience, and a finding starts squawk once', () => {
  const calls = [];
  const pauses = [];
  const start = ([name]) => {
    calls.push(name);
    if (name === 'run') return { status: 1, stdout: JSON.stringify([{ file: 'a.sql', line: 1, rule_name: 'some-rule', message: 'no' }]) };
    return calls.filter((c) => c === 'pull').length === 2 ? { status: 0 } : { status: 1, stderr: 'unexpected status: 502 Bad Gateway' };
  };
  const dir = branch({ 'V003.00__a.sql': 'SELECT 1;' });
  const { problems } = check(dir, { base: 'main', start, time: { now: () => 0, pause: (s) => pauses.push(s) } });
  assert.deepEqual(problems, [{ file: 'a.sql', line: 2, text: 'some-rule: no' }]);
  assert.deepEqual(calls, ['image', 'pull', 'pull', 'run']);
  assert.deepEqual(pauses, [5]);
  const away = (args) => ({ status: 1, stderr: `${args[0]}: pull access denied for squawk` });
  assert.throws(() => check(dir, { base: 'main', start: away }), /^Error: squawk: pull: pull access denied for squawk$/);
});

test('run.mjs says that squawk could not start and ends with 2', () => {
  const dir = branch({ 'V003.00__a.sql': 'SELECT 1;' });
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('run.mjs', import.meta.url)), '--base', 'main', 'migrations'],
    { cwd: dir, encoding: 'utf8', env: { ...process.env, DOCKER_HOST: 'unix:///nonexistent/docker.sock' } });
  assert.equal(run.status, 2, run.stdout);
  assert.match(run.stderr, /^BROKEN migrations could not run: squawk: /);
});

// One script that each rule refuses. A rule may find more than one thing in it, but its own name has to be there.
const EXAMPLES = {
  'adding-field-with-default': 'ALTER TABLE t_car ADD COLUMN IF NOT EXISTS a UUID DEFAULT gen_random_uuid();',
  'adding-foreign-key-constraint': 'ALTER TABLE t_car ADD CONSTRAINT fk FOREIGN KEY (a) REFERENCES t_trip (id);',
  'adding-not-nullable-field': 'ALTER TABLE t_car ALTER COLUMN a SET NOT NULL;',
  'adding-required-field': 'ALTER TABLE t_car ADD COLUMN IF NOT EXISTS a TEXT NOT NULL;',
  'adding-serial-primary-key-field': 'ALTER TABLE t_car ADD PRIMARY KEY (id);',
  'ban-alter-domain-with-add-constraint': 'ALTER DOMAIN d ADD CONSTRAINT c CHECK (VALUE > 0);',
  'ban-alter-identity': 'ALTER TABLE t_car ALTER COLUMN id SET GENERATED ALWAYS;',
  'ban-char-field': 'CREATE TABLE IF NOT EXISTS t_a (a CHAR(3));',
  'ban-concurrent-index-creation-in-transaction': 'SELECT 1;\nCREATE INDEX CONCURRENTLY IF NOT EXISTS i ON t_car (id);',
  'ban-create-domain-with-constraint': 'CREATE DOMAIN d AS INT CHECK (VALUE > 0);',
  'ban-drop-column': 'ALTER TABLE t_car DROP COLUMN IF EXISTS a;',
  'ban-drop-constraint': 'ALTER TABLE t_car DROP CONSTRAINT IF EXISTS a;',
  'ban-drop-database': 'DROP DATABASE IF EXISTS a;',
  'ban-drop-default': 'ALTER TABLE t_car ALTER COLUMN a DROP DEFAULT;',
  'ban-drop-domain': 'DROP DOMAIN IF EXISTS d;',
  'ban-drop-extension': 'DROP EXTENSION IF EXISTS e;',
  'ban-drop-function': 'DROP FUNCTION IF EXISTS f;',
  'ban-drop-generated-expression': 'ALTER TABLE t_car ALTER COLUMN a DROP EXPRESSION;',
  'ban-drop-not-null': 'ALTER TABLE t_car ALTER COLUMN a DROP NOT NULL;',
  'ban-drop-schema': 'DROP SCHEMA IF EXISTS s;',
  'ban-drop-sequence': 'DROP SEQUENCE IF EXISTS s;',
  'ban-drop-table': DROP,
  'ban-drop-type': 'DROP TYPE IF EXISTS t;',
  'ban-drop-view': 'DROP VIEW IF EXISTS v;',
  'ban-duplicate-column-assignments': 'UPDATE t_car SET a = 1, a = 2;',
  'ban-set-schema': 'ALTER TABLE t_car SET SCHEMA s;',
  'ban-truncate-cascade': 'TRUNCATE t_car CASCADE;',
  'ban-uncommitted-transaction': 'BEGIN;\nSELECT 1;',
  'changing-column-type': 'ALTER TABLE t_car ALTER COLUMN a TYPE BIGINT;',
  'constraint-missing-not-valid': 'ALTER TABLE t_car ADD CONSTRAINT c CHECK (a > 0);',
  'disallowed-unique-constraint': 'ALTER TABLE t_car ADD CONSTRAINT u UNIQUE (a);',
  'dropping-foreign-key-constraint': 'ALTER TABLE t_car DROP CONSTRAINT IF EXISTS t_car_a_fkey;',
  'identifier-too-long': `CREATE TABLE IF NOT EXISTS t_${'a'.repeat(70)} (a BIGINT);`,
  'prefer-bigint-over-smallint': 'CREATE TABLE IF NOT EXISTS t_a (a SMALLINT);',
  'prefer-identity': 'CREATE TABLE IF NOT EXISTS t_a (a BIGSERIAL);',
  'prefer-repack': 'VACUUM FULL t_car;',
  'prefer-robust-stmts': 'CREATE INDEX CONCURRENTLY i ON t_car (id);',
  'prefer-timestamp-tz': 'CREATE TABLE IF NOT EXISTS t_a (a TIMESTAMP);',
  'renaming-column': 'ALTER TABLE t_car RENAME COLUMN a TO b;',
  'renaming-object': 'ALTER VIEW v RENAME TO w;',
  'renaming-table': 'ALTER TABLE t_car RENAME TO t_a;',
  'require-concurrent-index-creation': INDEX,
  'require-concurrent-index-deletion': 'DROP INDEX IF EXISTS i;',
  'require-concurrent-partition-detach': 'ALTER TABLE t_car DETACH PARTITION p;',
  'require-concurrent-reindex': 'REINDEX TABLE t_car;',
  'require-enum-value-ordering': "ALTER TYPE t ADD VALUE IF NOT EXISTS 'a';",
  'transaction-nesting': 'BEGIN;\nSELECT 1;\nCOMMIT;',
  'unused-ignore': '-- squawk-ignore no-such-rule -- a reason that is long enough\nSELECT 1;',
};

test('each rule that is on refuses its example, and those that are off refuse nothing', () => {
  const fileOf = (rule) => `${COMMON}/${rule}.sql`;
  const passes = `${COMMON}/passes.sql`;
  const dir = branch({
    ...Object.fromEntries(Object.entries(EXAMPLES).map(([rule, sql]) => [fileOf(rule), sql])),
    [passes]: 'CREATE TABLE IF NOT EXISTS t_a (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name VARCHAR(80) NOT NULL, cents INTEGER);\n'
      + 'ALTER TABLE t_car ADD COLUMN IF NOT EXISTS note VARCHAR(500);\nUPDATE t_car SET note = \'\' WHERE id = 1;',
  });
  const all = squawk(dir, [...Object.keys(EXAMPLES).map(fileOf), passes]);
  const missed = Object.keys(EXAMPLES).filter((rule) => !all.some((p) => p.file === fileOf(rule) && p.text.startsWith(`${rule}: `)));
  assert.deepEqual(missed.map((rule) => [rule, all.filter((p) => p.file === fileOf(rule)).map((p) => p.text)]), []);
  assert.deepEqual(all.filter((p) => p.file === passes), []);
});
