// The sync with the blueprint (docs/agents.md, "In step with the blueprint"), once a day from the pulse.
//   blueprint -> project   a newer release becomes a pull request in each repository, merged when its checks are green.
//                          What cannot be joined, and improvements of code that is the project's, become a ticket.
//   project -> blueprint   lessons, changes to files of the blueprint and new tools, checks and playbooks, merged here, go to the role blueprint-keeper once.
// Which files change, and how, is decided by tools/update.mjs of the blueprint; here is only what concerns GitHub.
// Usage: GH_TOKEN=... BLUEPRINT_TOKEN=... GITHUB_REPOSITORY=owner/devtools node tools/orchestrator/blueprint.mjs [--dry-run]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createIssue } from './fields.mjs';
import { all, api, dispatch, fullName, gitEnv, home, inRepo, mergeWhenGreen, repo } from './gh.mjs';
import { gateState, parseRun } from './decide.mjs';
import { LIMIT_PATH, phaseOf } from './limit.mjs';
import { openPull, propose } from './propose.mjs';
import { readFile, saveFile, updateFile } from './run-store.mjs';
import { BLUEPRINT } from './settings.mjs';
import { dryRun, inEvery } from './tickets.mjs';

export const KEEPER = 'blueprint-keeper';
/** On the data branch: what the keeper has judged ("repository:path" to a hash of the change) and what waits for it. */
export const NEWS_PATH = 'blueprint.json';
export const BRANCH = 'blueprint/update';
/** The branches of this project in the blueprint. Its orchestrator looks after these alone; other projects have their own. */
export const returnBranch = (homeName = home().split('/')[1]) => `maintenance/from-${homeName}-`;
const LOOK = 'Improvements of the blueprint to look at';
const PROPOSE = 'Open the pull request with the new blueprint';
/** GitHub takes 65,536 characters; the full text is on the data branch. */
const ROOM = 50_000;

const keyOf = (n) => `${n.repo}:${n.path}`;
/** The news that the keeper has not judged yet. */
export const fresh = (news, judged = {}) => news.filter((n) => judged[keyOf(n)] !== n.hash);
/** After its run: all that waited is judged, also what stays in the project only. */
export const judgedNow = (record) => (record?.waiting?.length
  ? { ...record, judged: { ...record.judged, ...Object.fromEntries(record.waiting.map((n) => [keyOf(n), n.hash])) }, waiting: [] } : record);

/** What one run of the keeper can judge with care, in characters; the rest comes with the next run. */
export const PORTION = 120_000;
/** Lessons and changes first, then the new files. A piece that is too large alone still gets a run of its own. */
export function portion(waiting, room = PORTION) {
  const sorted = [...waiting.filter((n) => !n.added), ...waiting.filter((n) => n.added)];
  let left = room;
  const fits = sorted.filter((n) => { const size = n.diff?.length ?? 0; if (size > left) return false; left -= size; return true; });
  return fits.length ? fits : sorted.slice(0, 1);
}

/** What waits, as the keeper reads it. */
export const newsText = (waiting) => ['# News of the project', ...waiting.map((n) => `## ${n.repo}: ${n.path}\n\n${n.lesson ? 'A lesson of the project.'
  : n.added ? 'A new file of the project, which the blueprint does not have.'
  : `A file of the blueprint, changed by the project.${n.source ? ` In the blueprint it is \`${n.source}\`.` : ''}`}\n\n${fenced(n.diff, n.lesson ? 'markdown' : n.added ? n.path.split('.').at(-1) : 'diff')}`)].join('\n\n');

function fenced(text, language) {
  const longest = Math.max(2, ...[...text.matchAll(/`{3,}/g)].map((m) => m[0].length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}${language}\n${text.trimEnd()}\n${fence}`;
}

const code = (path) => `\`${path}\``;
const list = (title, items) => (items.length ? `\n\n## ${title}\n\n${items.map((x) => `- ${x}`).join('\n')}` : '');
export const titleOf = (version) => `chore: update the blueprint to ${version}`;

export function pullBody({ from, to, write, remove, kept, yours, cameHome }) {
  return `The files of the blueprint, from ${from.version} to ${to.version}${from.commit ? `: https://github.com/${BLUEPRINT.full}/compare/${from.commit}...${to.commit}` : ''}`
    + list('Written', write.map(code)) + list('Removed', remove.map(code))
    + list('Lessons of this project that all projects have now', cameHome.map((c) => `${code(c.path)} is ${code(c.home)}`))
    + (kept.length || yours.length ? `\n\nWhat an update must not decide is in the ticket "${LOOK}".` : '');
}

/** The ticket for what the update left alone, or null. `file` is where the full text is. */
export function lookTicket({ from, to, kept, yours }, file) {
  if (!kept.length && !yours.length) return null;
  const parts = [
    ...kept.map((k) => ({ ...k, head: `### ${code(k.path)}\n\n${k.why} Bring the change in, or leave our text and say why.` })),
    ...yours.map((y) => ({ ...y, head: `### ${code(y.path)}\n\nOur own code, which started from the blueprint.` })),
  ];
  let left = ROOM;
  const texts = parts.map(({ head, diff }) => {
    const text = diff && diff.length <= Math.min(left, ROOM / 3) ? `${head}\n\n${fenced(diff, 'diff')}` : `${head}${diff ? '\n\nToo long for here.' : ''}`;
    left -= text.length;
    return text;
  });
  return {
    title: `${LOOK} (${to.version})`, labels: ['type:chore', 'P2', 'agent:ready'],
    body: `<!-- from:${from.commit} -->\n## Goal\nThe blueprint went from ${from.version} to ${to.version}. The files below are ours or were changed by us, so the update left them alone. Take over what is good for this repository.\n\n`
      + '## Acceptance criteria\n- [ ] Every change below is taken over, or a comment on this ticket says why not\n- [ ] The checks are green\n\n'
      + `## Where to look\n${parts.map((p) => `- ${code(p.path)}`).join('\n')}\n\n`
      + `All changes in full: \`gh api "repos/${home()}/contents/${file}?ref=agent-runs" -H "Accept: application/vnd.github.raw"\`\n\n## What changed in the blueprint\n\n${texts.join('\n\n')}`,
  };
}

/** While the update has not landed, its ticket is written again for a newer release, unless somebody works on it. */
export const sameLook = (issues, from) => issues.find((i) => i.title.startsWith(LOOK) && i.body?.startsWith(`<!-- from:${from.commit} -->`)
  && !i.labels.some((l) => ['agent:working', 'agent:waiting', 'agent:blocked'].includes(l.name))) ?? null;

export const redTicket = (version, number) => ({
  title: `The update to blueprint ${version} fails its checks`, labels: ['type:bug', 'P1', 'agent:ready'],
  body: `## Goal\nPull request #${number} brings the new blueprint, but its checks fail here. Make this repository fit it.\n\n`
    + `## Acceptance criteria\n- [ ] The branch \`${BRANCH}\` is merged into the branch of this ticket\n- [ ] The checks pass, without weakening one\n- [ ] When the blueprint itself is wrong, the file is repaired here too; the change goes back to the blueprint by itself\n\n`
    + `#${number} closes by itself after this is merged.`,
});

/** Only the owner may change the rules that judge pull requests, so they open this one; it needs one click. */
export function ownerTicket({ from, to, guard, ...rest }) {
  const query = new URLSearchParams({ expand: '1', title: titleOf(to.version), body: 'The new blueprint, opened by the owner because it changes the gates.' });
  return {
    title: PROPOSE, labels: ['needs-owner', 'P1'], assignees: [repo().split('/')[0]],
    body: `Version ${to.version} changes how pull requests are judged, which only you may do. Look at it, then press "Create pull request"; it merges by itself when its checks are green:\n\nhttps://github.com/${repo()}/compare/main...${BRANCH}?${query}\n\n`
      + `Why it needs you:\n${guard.map((g) => `- ${g}`).join('\n')}\n\n${pullBody({ from, to, ...rest })}`,
  };
}

const NO_ACCESS = 'Give the App of the agents access to the blueprint';

const run = (command, args, options = {}) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...options });
const clone = (name, folder, token, ...more) => run('git', ['-c', 'core.longpaths=true', 'clone', '-q', ...more, `https://github.com/${name}.git`, folder], { env: gitEnv(token) });

/** Creates a ticket, or writes the open one again. */
async function put(ticket, open) {
  if (open?.title === ticket.title && open.body === ticket.body) return;
  console.log(`${dryRun ? 'would write' : 'writes'}: ${ticket.title}`);
  if (dryRun) return;
  if (open) await api(`/{repo}/issues/${open.number}`, { method: 'PATCH', body: { title: ticket.title, body: ticket.body } });
  else await createIssue(ticket);
}

/** Brings one repository to the release; returns its news for the blueprint. */
async function updateOne({ name, blueprint, folder }) {
  const target = join(folder, name);
  clone(repo(), target, process.env.GH_TOKEN, '--depth', '1', '--branch', 'main');
  if (!existsSync(join(target, '.blueprint.json'))) { console.log(`${name}: the blueprint is not installed`); return []; }
  // The tool of the blueprint gets no token
  const { GH_TOKEN: _, BLUEPRINT_TOKEN: __, ...env } = process.env;
  const report = JSON.parse(run(process.execPath, [join(blueprint, 'tools/update.mjs'), '--to', target, '--json'], { env }));
  const { from, to, write, remove, guard } = report;
  const news = report.news.map((n) => ({ ...n, repo: name }));
  const issues = (await all('/{repo}/issues?state=open')).filter((i) => !i.pull_request);
  let pull = await openPull(BRANCH);
  const close = async () => {
    if (!dryRun) await api(`/{repo}/pulls/${pull.number}`, { method: 'PATCH', body: { state: 'closed' } });
    pull = null;
  };
  const owners = issues.find((i) => i.title === PROPOSE);
  if (!write.length && !remove.length) {
    console.log(`${name}: up to date with ${to.version}`);
    // Its changes arrived another way, for example in the pull request of the ticket about its checks
    if (pull) {
      await close();
      if (!dryRun) await api(`/{repo}/git/refs/heads/${BRANCH}`, { method: 'DELETE', allow: [404, 422] });
    }
    if (owners && !dryRun) await api(`/{repo}/issues/${owners.number}`, { method: 'PATCH', body: { state: 'closed' } });
    return news;
  }
  const file = `blueprint/${name}-${from.version}-${to.version}.json`;
  const look = lookTicket(report, file);
  if (look) {
    if (!dryRun) await saveFile(file, { kept: report.kept, yours: report.yours }, `chore(runs): what blueprint ${to.version} changed for ${name}`);
    // Also a closed one: the work may be done before the update has landed
    const known = (await all('/{repo}/issues?state=all')).some((i) => i.title === look.title);
    if (!known) await put(look, sameLook(issues, from));
  }
  const title = titleOf(to.version);
  const mergeable = pull && (await api(`/{repo}/pulls/${pull.number}`)).mergeable_state;
  if (pull?.title === title && mergeable !== 'dirty') {
    const [runs, statuses] = await Promise.all([all(`/{repo}/commits/${pull.head.sha}/check-runs`, 'check_runs'), all(`/{repo}/commits/${pull.head.sha}/statuses`)]);
    const checks = gateState(runs, statuses);
    console.log(`${name}: #${pull.number} waits, its checks: ${checks}`);
    const red = redTicket(to.version, pull.number);
    if (checks === 'failure' && !issues.some((i) => i.title === red.title)) await put(red);
    // Opened by the owner: nobody has said yet that it may merge
    if (!pull.auto_merge && checks !== 'failure' && !dryRun) await mergeWhenGreen({ number: pull.number, id: pull.node_id, sha: pull.head.sha });
    return news;
  }
  // The gate guard would refuse it from the agents, however often its checks run
  if (guard.length && pull && pull.user.login.toLowerCase() !== repo().split('/')[0].toLowerCase()) await close();
  const files = Object.fromEntries([...write.map((p) => [p, readFileSync(join(target, p), 'utf8')]), ...remove.map((p) => [p, null])]);
  await propose({ files, title, body: pullBody(report), branch: BRANCH, open: !guard.length });
  if (guard.length && !pull) await put(ownerTicket(report), owners);
  return news;
}

/** Hands what is new to the keeper, one run at a time, and only while the plan has capacity. */
async function sendBack(news) {
  const stored = (await readFile(NEWS_PATH))?.record ?? {};
  const unjudged = fresh(news, stored.judged);
  if (!unjudged.length) return console.log('Nothing new for the blueprint');
  const waiting = portion(unjudged);
  console.log(`New for the blueprint, ${waiting.length} of ${unjudged.length} now:\n${waiting.map((n) => `  ${keyOf(n)}`).join('\n')}`);
  const runs = (await api('/{home}/actions/workflows/agent.yml/runs?per_page=100')).workflow_runs;
  if (runs.some((r) => r.status !== 'completed' && parseRun(r.display_title).role === KEEPER)) return console.log('The keeper is at work');
  const pulls = await inRepo(BLUEPRINT.name, () => all('/{repo}/pulls?state=open'));
  if (pulls.some((p) => p.head.ref.startsWith(returnBranch()))) return console.log('The last pull request in the blueprint is still open');
  if (phaseOf((await readFile(LIMIT_PATH))?.record, Date.now()) !== 'over') return console.log('The plan has no capacity; tomorrow again');
  if (dryRun) return console.log('would start the keeper');
  await updateFile(NEWS_PATH, (r) => ({ judged: {}, ...r, waiting }), 'chore(runs): news for the blueprint');
  await dispatch('agent.yml', { role: KEEPER, repo: BLUEPRINT.name, reason: 'scheduled' });
}

async function main() {
  if (!BLUEPRINT) return console.log('No blueprint is named in agents/settings.json');
  const folder = mkdtempSync(join(tmpdir(), 'sync-'));
  try {
    const blueprint = join(folder, '.blueprint');
    const known = (await inRepo(home(), () => all('/{repo}/issues?state=open'))).find((i) => i.title === NO_ACCESS);
    try {
      if (process.env.BLUEPRINT_ACCESS === 'failure') throw new Error('the App got no token for it');
      clone(BLUEPRINT.full, blueprint, process.env.BLUEPRINT_TOKEN);
    } catch (error) {
      console.log(`::warning::${BLUEPRINT.full} cannot be read: ${String(error.stderr ?? error.message).slice(0, 300)}`);
      if (known) return undefined;
      return await inRepo(home(), () => put({
        title: NO_ACCESS, labels: ['needs-owner', 'P2'], assignees: [home().split('/')[0]],
        body: `The daily sync cannot read \`${BLUEPRINT.full}\`. GitHub → Settings → Applications → the App of the agents → Configure: add that repository. Without a blueprint, set \`"blueprint": null\` in \`agents/settings.json\`.\n\nThis ticket closes by itself.`,
      }));
    }
    if (known && !dryRun) await inRepo(home(), () => api(`/{repo}/issues/${known.number}`, { method: 'PATCH', body: { state: 'closed' } }));
    const tag = run('git', ['tag', '--list', 'v[0-9]*', '--sort=-version:refname'], { cwd: blueprint }).split('\n')[0];
    if (!tag) return console.log('The blueprint has no release yet');
    run('git', ['-c', 'core.longpaths=true', 'checkout', '-q', tag], { cwd: blueprint });
    const open = BLUEPRINT.own && !(await inRepo(BLUEPRINT.name, () => api('/{repo}'))).private;
    const news = [];
    await inEvery('Blueprint', async ({ name }) => {
      const found = await updateOne({ name, blueprint, folder });
      // What a private project knows never reaches a blueprint that everybody can read
      if (open && found.length && (await api('/{repo}')).private) console.log(`${name} is private and the blueprint is not: nothing goes back`);
      else news.push(...found);
    });
    if (BLUEPRINT.own) await sendBack(news);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

if (process.argv[1]?.endsWith('orchestrator/blueprint.mjs') || process.argv[1]?.endsWith('orchestrator\\blueprint.mjs')) await main();
