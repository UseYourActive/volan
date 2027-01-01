// Runs every check of this folder on the repository.
// Usage: node tools/checks/run.mjs [--base origin/main] [name ...]
// Exit codes: 0 clean, 1 a rule is broken, 2 a check could not run. "Could not run" is never a pass.
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { partsIn } from './lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const at = args.indexOf('--base');
const base = at < 0 ? process.env.BASE_REF || null : args.splice(at, 2)[1];
const all = readdirSync(here).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs') && !['lib.mjs', 'run.mjs', 'quick.mjs', 'actionlint.mjs', 'commit-message.mjs'].includes(f))
  .map((f) => f.slice(0, -4));
const unknown = args.filter((a) => !all.includes(a));
if (unknown.length) {
  console.error(`No such check: ${unknown.join(', ')}. There are: ${all.join(', ')}`);
  process.exit(2);
}

// GitHub reads these characters as part of the command, so text from files is escaped.
const escape = (s) => String(s).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
/** The result for the repository and all its parts as one; a part's files get its folder in front. */
function together(results) {
  const ran = results.filter(({ result }) => !result.skipped);
  if (!ran.length) return { skipped: [...new Set(results.map(({ result }) => result.skipped))].join('; ') };
  return {
    looked: ran.reduce((sum, { result }) => sum + result.looked, 0),
    problems: ran.flatMap(({ folder, result }) => result.problems.map((p) => (folder ? { ...p, file: `${folder}/${p.file}` } : p))),
  };
}
const folders = partsIn(process.cwd()).map((p) => p.folder);
let code = 0;
for (const name of args.length ? args : all) {
  try {
    const { check, IN_PARTS } = await import(pathToFileURL(join(here, `${name}.mjs`)));
    const result = together(['', ...(IN_PARTS ? folders : [])].map((folder) => ({ folder, result: check(join(process.cwd(), folder), { base }) })));
    if (result.skipped) { console.log(`skip  ${name}: ${result.skipped}`); continue; }
    for (const p of result.problems) {
      console.log(process.env.GITHUB_ACTIONS ? `::error file=${escape(p.file)},line=${p.line ?? 1}::${escape(p.text)}` : `      ${p.file}:${p.line ?? 1} ${p.text}`);
    }
    console.log(`${result.problems.length ? 'FAIL ' : 'ok   '} ${name}: ${result.looked} looked at, ${result.problems.length} problems`);
    if (result.problems.length) code = Math.max(code, 1);
  } catch (error) {
    console.error(`BROKEN ${name} could not run: ${error.message}`);
    code = 2;
  }
}
process.exit(code);
