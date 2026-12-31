// Turns what SonarQube Cloud found on main into tickets in the repository it is about: the most serious first, at most
// three open at a time in each, no finding twice. plan() is pure (tested). The key of a project at SonarQube is
// owner_repository, as SonarQube proposes it. A repository of the whole project is one project there, or one for each
// part, whose key also has the name of the part. A public project is read without SONAR_TOKEN.
// Usage: SONAR_ORGANIZATION=... SONAR_TOKEN=... GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools node tools/orchestrator/sonar-tickets.mjs [--dry-run]
import { all, repo } from './gh.mjs';
import { shortName } from './deploy.mjs';
import { builderOf, PARTS, pathIn } from './settings.mjs';
import { inEvery, open } from './tickets.mjs';

export const LABEL = 'sonarqube';
export const MAX_OPEN = 3;
/** A ticket stays small enough for one run. */
export const MAX_PER_TICKET = 15;
const MARK = /<!-- sonar:([^>]*) -->/;
/** Higher is more serious. Covers both the new impact severities and the older issue severities. */
const RANK = { BLOCKER: 5, HIGH: 4, CRITICAL: 4, MEDIUM: 3, MAJOR: 3, LOW: 2, MINOR: 2, INFO: 1 };
const PRIORITY = { 5: 'P1', 4: 'P1', 3: 'P2' }; // among sonarqube tickets only: decide.mjs starts them after all other work

export const rankOf = (finding) => RANK[finding.severity] ?? 0;
/** Keys of the findings a ticket was written for, from the marker in its body. */
export const keysOf = (body) => (body?.match(MARK)?.[1] ?? '').split(',').filter(Boolean);

/**
 * @param {object} input findings ({ key, rule, severity, file, line, message }), tickets (earlier tickets of this
 *   script: { state, body }), kind of the repository, limit (most open at a time)
 * @returns {object[]} tickets to open now ({ title, body, labels }), the most serious first
 */
export function plan({ findings, tickets, kind = 'other', limit = MAX_OPEN }) {
  const slots = limit - tickets.filter((t) => t.state === 'open').length;
  if (slots <= 0) return [];
  const done = new Set(tickets.flatMap((t) => keysOf(t.body))); // open or closed: never the same finding twice
  const byRule = new Map();
  for (const f of findings) {
    if (done.has(f.key)) continue;
    byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f]);
  }
  const groups = [];
  for (const list of byRule.values()) {
    list.sort((a, b) => rankOf(b) - rankOf(a) || a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0));
    for (let i = 0; i < list.length; i += MAX_PER_TICKET) groups.push(list.slice(i, i + MAX_PER_TICKET));
  }
  const rank = (g) => Math.max(...g.map(rankOf));
  groups.sort((a, b) => rank(b) - rank(a) || b.length - a.length || a[0].rule.localeCompare(b[0].rule) || a[0].file.localeCompare(b[0].file));
  return groups.slice(0, slots).map((g) => toTicket(g, kind));
}

function toTicket(group, kind) {
  const [first] = group;
  const where = group.map((f) => `- [ ] \`${f.file}${f.line ? `:${f.line}` : ''}\` (${f.severity}): ${f.message}`);
  return {
    title: `Fix SonarQube rule ${first.rule}: ${first.message}`.slice(0, 120),
    labels: [LABEL, 'type:bug', PRIORITY[Math.max(...group.map(rankOf))] ?? 'P3', `role:${builderOf(kind, group.map((f) => f.file))}`, 'agent:ready'],
    body: [
      '## Goal',
      `SonarQube reports ${group.length} older finding(s) of rule \`${first.rule}\` on \`main\`. Fix them in the code.`,
      '',
      '## Findings',
      ...where,
      '',
      '## Acceptance criteria',
      '- [ ] Every finding above is fixed in the code; none is marked "won\'t fix" or "false positive"',
      '- [ ] No test, threshold or quality gate is weakened',
      '- [ ] The quality gate of SonarQube passes on the pull request; the pull request proves it',
      '',
      '## Where to look',
      ...[...new Set(group.map((f) => f.file))].map((f) => `- \`${f}\``),
      `- The rule \`${first.rule}\`: \`show_rule\` of the SonarQube tools explains it.`,
      '',
      `<!-- sonar:${group.map((f) => f.key).join(',')} -->`,
    ].join('\n'),
  };
}

/** The impact severity where SonarQube Cloud has one, else the older severity. */
export function fromSonar(issue, projectKey) {
  const impacts = issue.impacts ?? [];
  const severity = impacts.map((i) => i.severity).sort((a, b) => (RANK[b] ?? 0) - (RANK[a] ?? 0))[0] ?? issue.severity;
  return {
    key: issue.key, rule: issue.rule, severity, line: issue.line,
    file: issue.component.startsWith(`${projectKey}:`) ? issue.component.slice(projectKey.length + 1) : issue.component,
    message: issue.message,
  };
}

/** The projects at SonarQube that hold a repository: { key, part }, part null for the whole of it. `exists` asks SonarQube. */
export async function projectsOf({ full, name }, parts, exists) {
  const whole = full.replace('/', '_');
  if (await exists(whole)) return [{ key: whole, part: null }];
  const found = [];
  for (const part of parts.filter((p) => p.repo === name && p.folder)) {
    const key = `${whole}_${shortName(part.name, parts)}`;
    if (await exists(key)) found.push({ key, part });
  }
  return found;
}

const headers = () => (process.env.SONAR_TOKEN ? { authorization: `Bearer ${process.env.SONAR_TOKEN}` } : {});
async function isThere(projectKey) {
  const response = await fetch(`https://sonarcloud.io/api/components/show?component=${encodeURIComponent(projectKey)}`, { headers: headers() });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`SonarQube project ${projectKey}: ${response.status} ${await response.text()}`);
  return true;
}

async function sonarFindings(projectKey) {
  const found = [];
  for (let page = 1; ; page++) {
    const query = new URLSearchParams({ componentKeys: projectKey, branch: 'main', issueStatuses: 'OPEN,CONFIRMED', ps: '500', p: String(page) });
    const response = await fetch(`https://sonarcloud.io/api/issues/search?${query}`, { headers: headers() });
    if (!response.ok) throw new Error(`SonarQube issues: ${response.status} ${await response.text()}`);
    const data = await response.json();
    found.push(...data.issues.map((i) => fromSonar(i, projectKey)));
    if (data.issues.length < 500 || found.length >= 10_000) return found; // the API stops at 10 000
  }
}

if (process.argv[1]?.endsWith('sonar-tickets.mjs')) {
  if (!process.env.SONAR_ORGANIZATION) console.log('SonarQube is not set up (variable SONAR_ORGANIZATION)');
  else await inEvery('SonarQube', async ({ name, kind }) => {
    const projects = await projectsOf({ full: repo(), name }, PARTS, isThere);
    if (!projects.length) return console.log(`${name}: not at SonarQube`);
    const findings = [];
    for (const { key, part } of projects) findings.push(...(await sonarFindings(key)).map((f) => (part ? { ...f, file: pathIn(part, f.file) } : f)));
    const tickets = (await all(`/{repo}/issues?state=all&labels=${LABEL}`)).filter((t) => !t.pull_request);
    const planned = plan({ findings, tickets, kind });
    console.log(`${name}: ${findings.length} findings on main, ${planned.length} new tickets`);
    await open(planned);
  });
}
