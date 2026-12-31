// Chooses the languages CodeQL analyses: those the repository has, and in a pull request only those of its changed files,
// because the analysis of a language reads only files of that language. The app is an analysis of its own: CodeQL reads
// Kotlin only while it is built, and the Java of the services shall not wait for that.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const FILES = {
  'java-kotlin': [/\.java$/],
  android: [/\.kt$/],
  'javascript-typescript': [/\.([cm]?[jt]s|[jt]sx|html?|vue)$/],
  actions: [/^\.github\/workflows\//, /(^|\/)action\.ya?ml$/],
};
/** A changed library can open a hole in code that did not change. */
const ALSO = {
  'java-kotlin': [/(^|\/)pom\.xml$/],
  android: [/\.gradle\.kts$/, /(^|\/)gradle\.properties$/, /(^|\/)gradle\/(libs\.versions\.toml|wrapper\/)/, /(^|\/)([\w-]+-)?gradle\.lockfile$/],
  'javascript-typescript': [/(^|\/)package(-lock)?\.json$/],
};
/** How the analysis itself works: a change is tried with every language. */
const ANALYSIS = [/^\.github\/workflows\/codeql\.yml$/, /^\.github\/codeql\//, /^tools\/ci\/languages\.mjs$/];

/**
 * @param {string} event name of the event that started the run
 * @param {string[]} changed changed paths; empty when unknown
 * @param {string[]} all every path of the repository; CodeQL fails for a language without files
 */
export function languagesFor(event, changed, all) {
  const has = (files, patterns) => files.some((f) => patterns.some((re) => re.test(f)));
  const there = Object.keys(FILES).filter((language) => has(all, FILES[language]));
  if (event !== 'pull_request' || !changed.length || has(changed, ANALYSIS)) return there;
  return there.filter((language) => has(changed, [...FILES[language], ...(ALSO[language] ?? [])]));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { EVENT, BASE, GITHUB_OUTPUT } = process.env;
  // -z because Git otherwise rewrites names that are not plain letters; --no-renames shows also the old place of a moved file
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0').filter(Boolean);
  const changed = EVENT === 'pull_request' && BASE ? git('diff', '--name-only', '--no-renames', '-z', `${BASE}...HEAD`) : [];
  const line = `languages=${JSON.stringify(languagesFor(EVENT, changed, git('ls-files', '-z')))}`;
  console.log(line);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `${line}\n`);
}
