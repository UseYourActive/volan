// The rules for database scripts that people forget. Scripts live in db-migration/common (runs everywhere) and
// db-migration/<environment> (data for one environment); db-migration/callbacks holds no scripts, but what Flyway runs on
// each connection. Scripts that are new since base are also read by squawk, which knows what blocks a table in use.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { docker, fetchImage, listOf } from './actionlint.mjs';
import { added, changedOrRemoved, files, read } from './lib.mjs';

// Version 2.77.0. Which rules are on stands in squawk.toml.
const SQUAWK = 'ghcr.io/sbdchd/squawk@sha256:e309ddcd78a866a98fedcc959b61ea5b48ec35f60a5fd48c0dc20f17e4cb3061';
const SETTINGS = join(dirname(fileURLToPath(import.meta.url)), 'squawk.toml');

const SCRIPT = /^db-migration\/(?!callbacks\/)[^/]+\/[^/]+\.sql$/;
// Flyway also runs what lies deeper
const AT_ANY_DEPTH = /^db-migration\/(?!callbacks\/).+\.sql$/;

const NAME = /^V(\d+)\.(\d+)__[a-z0-9_]+\.sql$/;
const NEEDS_GUARD = /\b(CREATE\s+TABLE|CREATE\s+(?:UNIQUE\s+)?INDEX(?:\s+CONCURRENTLY)?|ADD\s+COLUMN|DROP\s+(?:TABLE|COLUMN|INDEX|VIEW))\b(?!\s+(?:CONCURRENTLY\s+)?IF\s+(?:NOT\s+)?EXISTS)/gi;
const NOT_NULL = /\bADD\s+COLUMN\b[^,;]*\bNOT\s+NULL\b[^,;]*/gi;

const withoutComments = (sql) => sql.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, '')).replace(/--[^\n]*/g, '');
const lineAt = (text, index) => text.slice(0, index).split('\n').length;

// "squawk-ignore <rule> -- <reason>" is how squawk itself reads it. Its other words switch off more than one place.
const EXCEPTION = /squawk-(?:ignore|disable)/i;
const WITH_REASON = /^\s*-- squawk-ignore [a-z-]+(?:, ?[a-z-]+)* -- \S.{9,}$/;

/**
 * What squawk finds in the scripts.
 * @param {string} root
 * @param {string[]} scripts paths below root
 * @param {typeof docker} start starts docker
 * @param time the clock and the pause of `fetchImage`
 * @throws when squawk did not run to its end, so that this is never a pass
 */
export function squawk(root, scripts, start = docker, time = undefined) {
  const missing = fetchImage(SQUAWK, start, time);
  if (missing) throw new Error(`squawk: ${missing}`);
  // As the owner of the files, who can read them wherever they are
  const user = process.getuid ? ['--user', `${process.getuid()}:${process.getgid()}`] : [];
  const found = listOf('squawk', start(['run', '--rm', '--pull', 'never', '--network', 'none', ...user, '-v', `${resolve(root, 'db-migration')}:/repo/db-migration:ro`,
    '-v', `${SETTINGS}:/squawk.toml:ro`, '-w', '/repo', SQUAWK, '--config', '/squawk.toml', '--reporter', 'json', ...scripts]));
  // It counts lines from 0
  return found.map((f) => ({ file: f.file, line: f.line + 1, text: `${f.rule_name}: ${f.message}${f.help ? `; ${f.help}` : ''}` }));
}

/** Also looked at in every part, when the repository holds the whole project. */
export const IN_PARTS = true;

export function check(root, { base, start, time } = {}) {
  const all = files(root, SCRIPT);
  if (!all.length) return { skipped: 'no db-migration folder with scripts' };
  const problems = [];
  const versions = new Map();
  for (const file of [...all].sort((a, b) => b.startsWith('db-migration/common/') - a.startsWith('db-migration/common/') || a.localeCompare(b))) {
    const [, folder, name] = file.split('/');
    const text = (read(root, file) ?? '').replace(/^\uFEFF/, '');
    const say = (t, line = 1) => problems.push({ file, line, text: t });
    const version = NAME.exec(name);
    if (!version) say('must be named like V001.00__what_it_does.sql');
    else {
      const key = `${Number(version[1])}.${Number(version[2])}`;
      const other = versions.get(`common ${key}`) ?? versions.get(`${folder} ${key}`);
      if (other) say(`has the same version as ${other}`);
      versions.set(`${folder} ${key}`, name);
    }
    const first = text.split('\n', 1)[0].trim();
    if (!first.startsWith('--') || first.length < 10) say('the first line must be a comment that says why');
    const code = withoutComments(text);
    for (const m of code.matchAll(NEEDS_GUARD)) say(`${m[0].replace(/\s+/g, ' ').toUpperCase()} needs IF [NOT] EXISTS, so that it can run twice`, lineAt(code, m.index));
    for (const m of code.matchAll(NOT_NULL)) {
      if (!/\bDEFAULT\b|\bGENERATED\b/i.test(m[0])) say('a new NOT NULL column without DEFAULT fails on a table with rows: add it, fill it, then add CHECK (... IS NOT NULL) NOT VALID and validate it', lineAt(code, m.index));
    }
  }
  if (base) {
    for (const file of changedOrRemoved(root, base).filter((f) => AT_ANY_DEPTH.test(f))) {
      problems.push({ file, text: 'is already merged: add a new script instead of changing this one' });
    }
    const fresh = added(root, base, AT_ANY_DEPTH).filter((f) => read(root, f) !== null);
    for (const file of fresh) {
      (read(root, file) ?? '').split('\n').forEach((text, i) => {
        if (EXCEPTION.test(text) && !WITH_REASON.test(text)) problems.push({ file, line: i + 1, text: 'an exception is written "-- squawk-ignore <rule> -- <reason>", in the line above the statement' });
      });
    }
    if (fresh.length) problems.push(...squawk(root, fresh, start, time));
  }
  return { problems, looked: all.length };
}
