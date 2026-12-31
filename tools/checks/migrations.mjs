// The rules for database scripts that people forget. Scripts live in db-migration/common (runs everywhere) and
// db-migration/<environment> (data for one environment).
import { changedOrRemoved, files, read } from './lib.mjs';

const NAME = /^V(\d+)\.(\d+)__[a-z0-9_]+\.sql$/;
const NEEDS_GUARD = /\b(CREATE\s+TABLE|CREATE\s+(?:UNIQUE\s+)?INDEX(?:\s+CONCURRENTLY)?|ADD\s+COLUMN|DROP\s+(?:TABLE|COLUMN|INDEX|VIEW))\b(?!\s+(?:CONCURRENTLY\s+)?IF\s+(?:NOT\s+)?EXISTS)/gi;
const NOT_NULL = /\bADD\s+COLUMN\b[^,;]*\bNOT\s+NULL\b[^,;]*/gi;

const withoutComments = (sql) => sql.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, '')).replace(/--[^\n]*/g, '');
const lineAt = (text, index) => text.slice(0, index).split('\n').length;

/** Also looked at in every part, when the repository holds the whole project. */
export const IN_PARTS = true;

export function check(root, { base } = {}) {
  const all = files(root, /^db-migration\/[^/]+\/[^/]+\.sql$/);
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
      if (!/\bDEFAULT\b|\bGENERATED\b/i.test(m[0])) say('a new NOT NULL column without DEFAULT fails on a table with rows: add it, fill it, then SET NOT NULL', lineAt(code, m.index));
    }
  }
  if (base) {
    for (const file of changedOrRemoved(root, base).filter((f) => /^db-migration\/.+\.sql$/.test(f))) {
      problems.push({ file, text: 'is already merged: add a new script instead of changing this one' });
    }
  }
  return { problems, looked: all.length };
}
