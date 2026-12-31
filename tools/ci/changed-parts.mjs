// Which parts of the project have to be built for this change. For a pull request the changes since the target branch. On
// main the changes since the last green run, so that a part stays on the list until it was built and tested successfully.
// When that is not known, all of them. Usage: BASE=<commit, for a pull request> GH_TOKEN=... node tools/ci/changed-parts.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const JAVA = ['library', 'test-data', 'business-service'];
/** At the top: whatever is no document belongs to the agents and their tools. */
const SITE = /^(docs\/|\.vitepress\/|tools\/site\/|package(-lock)?\.json$|project\.json$)/;
/** At the top, but every build with Maven uses it. */
const MAVEN = /^(\.mvn\/|pom\.xml$)/;
/** Plays Google when gitops tries the sign-in (gitops/tools/sign-in/try.mjs). */
const PLAYED_SIGN_IN = 'web/localdeployment/stand-ins/login.mjs';

/** The colours of the web client: a test of the app compares its own with them. */
const COLOURS = 'web/src/theme-colours.json';

/**
 * @param {string[]} files changed paths
 * @param {{ name: string, kind: string, folder: string }[]} parts
 * @returns {string[]} the short names of the parts to build, in the order of the project
 */
export function partsFor(files, parts) {
  const project = parts.find((p) => p.kind === 'devtools').name.slice(0, -'devtools'.length);
  const found = new Set();
  const add = (which) => parts.filter(which).forEach((p) => found.add(p.name.slice(project.length)));
  for (const file of files) {
    // Its diagrams are drawn there, wherever the document stands
    if (file.endsWith('.md')) add((p) => p.kind === 'documentation');
    const part = parts.find((p) => p.folder && file.startsWith(`${p.folder}/`));
    const pipeline = /^\.github\/workflows\/build-(.+)\.yml$/.exec(file)?.[1];
    if (part) {
      add((p) => p === part);
      if (file === PLAYED_SIGN_IN) add((p) => p.kind === 'gitops');
      if (file === COLOURS) add((p) => p.kind === 'android');
      // Built from what stands here, so whoever uses it is built again
      const from = JAVA.indexOf(part.kind);
      if (part.kind !== 'business-service' && from >= 0) add((p) => JAVA.indexOf(p.kind) > from);
    } else if (file.startsWith('tools/ci/')) add(() => true);
    else {
      if (MAVEN.test(file)) add((p) => JAVA.includes(p.kind));
      if (pipeline) add((p) => p.name === project + pipeline);
      add((p) => p.kind === (SITE.test(file) ? 'documentation' : 'devtools'));
    }
  }
  return parts.map((p) => p.name.slice(project.length)).filter((n) => found.has(n));
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0').filter(Boolean);

/** The commit of the last run on main in which everything was green, or null. */
async function lastGreen({ GITHUB_API_URL: url, GITHUB_REPOSITORY: repo, GH_TOKEN: token }) {
  const response = await fetch(`${url}/repos/${repo}/actions/workflows/checks.yml/runs?branch=main&event=push&status=success&per_page=1`, { headers: { authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`GitHub answers ${response.status}`);
  return (await response.json()).workflow_runs[0]?.head_sha ?? null;
}

async function main(env) {
  const { repositories } = JSON.parse(readFileSync('agents/repositories.json', 'utf8'));
  const parts = repositories.flatMap((r) => r.parts ?? []);
  let since = env.BASE || null;
  if (!since) {
    try { since = await lastGreen(env); } catch (error) { console.log(`::warning::${error.message}, so everything is built`); }
  }
  // After a history was rewritten the commit may be gone
  const known = since && spawnSync('git', ['merge-base', since, 'HEAD']).status === 0;
  // --no-renames shows also the old place of a moved file
  const names = known ? partsFor(git('diff', '-z', '--name-only', '--no-renames', `${since}...HEAD`), parts) : partsFor(['tools/ci/'], parts);
  console.log(`${known ? `Changed since ${since}` : 'Everything'}: ${names.join(', ') || 'nothing that is built'}`);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `parts=${JSON.stringify(names)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.env);
