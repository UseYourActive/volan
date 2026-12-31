// Writes docs/status.md: what waits for you, what is being built, what comes next, and how far the epics are, over all
// repositories of the project. It runs whenever the site is built; the page is not in Git.
// Without a token (GH_TOKEN), or when GitHub does not answer, the page says that the numbers are missing, and the rest
// of the site is built all the same.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DAY = 86_400_000;
const WEEKS = 6;
const LIST = 10;
const BUSY = ['agent:working', 'agent:waiting', 'agent:blocked'];

const names = (item) => item.labels.map((l) => l.name);
const has = (item, ...labels) => names(item).some((l) => labels.includes(l));
const rank = (item) => Number(/^P([0-3])$/.exec(names(item).find((l) => /^P[0-3]$/.test(l)) ?? 'P4')?.[1] ?? 4);
const byRank = (a, b) => rank(a) - rank(b) || a.created_at.localeCompare(b.created_at);

/** Monday 00:00 UTC of the week of a moment. */
export function weekStart(ms) {
  const d = new Date(ms);
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY;
}

/** @param {object[]} issues tickets and pull requests of every repository, as GitHub gives them, each with `repo` */
export function numbers(issues, now) {
  const tickets = issues.filter((i) => !i.pull_request && !has(i, 'epic'));
  const open = tickets.filter((i) => i.state === 'open').sort(byRank);
  const done = tickets.filter((i) => i.state === 'closed' && i.state_reason !== 'not_planned').sort((a, b) => b.closed_at.localeCompare(a.closed_at));
  const merged = issues.filter((i) => i.pull_request?.merged_at);
  const first = weekStart(now) - (WEEKS - 1) * 7 * DAY;
  const inWeek = (list, at, k) => list.filter((i) => Math.floor((Date.parse(at(i)) - first) / (7 * DAY)) === k).length;
  return {
    owner: open.filter((i) => has(i, 'needs-owner')),
    current: open.filter((i) => has(i, ...BUSY)),
    next: open.filter((i) => has(i, 'agent:ready') && !has(i, 'needs-owner', ...BUSY)),
    done,
    epics: issues.filter((i) => has(i, 'epic') && i.state === 'open').sort(byRank),
    weeks: Array.from({ length: WEEKS }, (_, k) => ({ from: new Date(first + k * 7 * DAY).toISOString().slice(0, 10), done: inWeek(done, (i) => i.closed_at, k), merged: inWeek(merged, (i) => i.pull_request.merged_at, k) })),
  };
}

/** Titles come from everywhere, and VitePress runs a page as a program: braces and brackets become plain signs. */
const plain = (s) => String(s).replace(/[\\|<>&{}[\]*_`]/g, (c) => `&#${c.charCodeAt(0)};`);
const HEAD = '# Status\n\nMade from the tickets of all repositories whenever this site is built, at least once a day. What happens at this moment: [Is everything running?](health.md)\n\n';

export function page(n, { project, now, reason }) {
  if (!n) return `${HEAD}::: warning The numbers are missing\n${plain(reason)} They return with the next build.\n:::\n`;
  const line = (i) => `- [${i.repo.slice(project.length + 1)} #${i.number}](${i.html_url}) ${plain(i.title)}`;
  const list = (items, empty) => (items.length ? [...items.slice(0, LIST).map(line), ...(items.length > LIST ? [`- and ${items.length - LIST} more`] : [])].join('\n') : empty);
  const epic = (i) => {
    const { total = 0, completed = 0 } = i.sub_issues_summary ?? {};
    return `| [${plain(i.title)}](${i.html_url}) | ${total ? `<progress value="${completed}" max="${total}" aria-label="${completed} of ${total}"></progress> ${completed} of ${total}` : 'no tickets yet'} |`;
  };
  return `${HEAD}_As of ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC._

| Waits for you | Being built | Next | Done |
| --- | --- | --- | --- |
| ${n.owner.length} | ${n.current.length} | ${n.next.length} | ${n.done.length} |

## Waits for you

${list(n.owner, 'Nothing.')}

## Epics

${n.epics.length ? `| Epic | Tickets done |\n| --- | --- |\n${n.epics.map(epic).join('\n')}` : 'No epic is open.'}

## Being built

${list(n.current, 'Nothing at the moment.')}

## Next

The most urgent first.

${list(n.next, 'No ticket is ready.')}

## Done last

${list(n.done, 'Nothing yet.')}

## The last weeks

| Week from | Tickets done | Pull requests merged |
| --- | --- | --- |
${n.weeks.map((w) => `| ${w.from} | ${w.done} | ${w.merged} |`).join('\n')}
`;
}

async function get(path, token) {
  const items = [];
  for (let at = 1; ; at++) {
    const response = await fetch(`https://api.github.com/repos/${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${at}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}.`);
    const batch = await response.json();
    if (!Array.isArray(batch)) return batch;
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

async function main() {
  const { owner, project } = JSON.parse(readFileSync('project.json', 'utf8'));
  const token = process.env.GH_TOKEN;
  const now = Date.now();
  let text;
  try {
    if (!token) throw new Error('There was no token for GitHub when the site was built.');
    // In a repository of the whole project the list is here
    const list = existsSync('agents/repositories.json') ? readFileSync('agents/repositories.json', 'utf8')
      : Buffer.from((await get(`${owner}/${project}-devtools/contents/agents/repositories.json`, token)).content, 'base64').toString('utf8');
    const { repositories } = JSON.parse(list);
    const all = await Promise.all(repositories.map(async ({ name }) => (await get(`${owner}/${name}/issues?state=all`, token)).map((i) => ({ ...i, repo: name }))));
    text = page(numbers(all.flat(), now), { project, now });
  } catch (error) {
    console.warn(`Status without numbers: ${error.message}`);
    text = page(null, { project, now, reason: error.message });
  }
  writeFileSync('docs/status.md', text);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
