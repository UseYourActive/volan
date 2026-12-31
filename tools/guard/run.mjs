// Compares a pull request with its base through the API (nothing from the pull request is executed) and reports the
// result as the commit status "gate-guard", which the agents wait for and the ruleset of main can require.
import { guard, RELEVANT } from './guard.mjs';

const { GH_TOKEN: token, GITHUB_REPOSITORY: repo, GITHUB_REPOSITORY_OWNER: owner, HEAD_SHA: sha, RUN_URL: url } = process.env;

async function api(path, { method = 'GET', body, allow = [] } = {}) {
  const response = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    method,
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28' },
    body: body && JSON.stringify(body),
  });
  if (allow.includes(response.status)) return null;
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  return response.json();
}
async function all(path) {
  const items = [];
  for (let page = 1; ; page++) {
    const chunk = await api(`${path}?per_page=100&page=${page}`);
    items.push(...chunk);
    if (chunk.length < 100) return items;
  }
}

const pr = (await all(`/commits/${sha}/pulls`)).find((p) => p.state === 'open' && p.head.sha === sha);
if (!pr) {
  console.log('No open pull request has this commit as its newest one');
  process.exit(0);
}
const { merge_base_commit: { sha: base } } = await api(`/compare/${pr.base.sha}...${sha}?per_page=1`);

async function content(path, ref) {
  const file = await api(`/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${ref}`, { allow: [404] });
  return file?.content ? Buffer.from(file.content, 'base64').toString('utf8') : null;
}

const files = (await all(`/pulls/${pr.number}/files`)).filter((f) => RELEVANT.test(f.filename) || RELEVANT.test(f.previous_filename ?? ''));
const changes = await Promise.all(files.map(async (f) => ({
  path: f.filename,
  oldPath: f.previous_filename,
  before: f.status === 'added' ? null : await content(f.previous_filename ?? f.filename, base),
  after: f.status === 'removed' ? null : await content(f.filename, sha),
})));
const problems = guard(changes);
const byOwner = pr.user.login === owner;
// Names of files come from the pull request, and GitHub reads these characters as part of the command
const escape = (s) => s.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
for (const problem of problems) console.log(`::${byOwner ? 'warning' : 'error'}::${escape(problem)}`);
const blocked = problems.length > 0 && !byOwner;
await api(`/statuses/${sha}`, {
  method: 'POST',
  body: {
    context: 'gate-guard', state: blocked ? 'failure' : 'success', target_url: url,
    description: (blocked ? problems[0] : 'The gates are intact').slice(0, 140),
  },
});
if (blocked) process.exit(1);
console.log(problems.length ? 'Allowed: the pull request comes from the owner of the repository' : 'The gates are intact');
