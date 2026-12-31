// Turns the open code scanning alerts on main (CodeQL, and the weekly Scorecard) of every repository into tickets there:
// one per rule. Scorecard checks that we decided against (`scorecardAccepted` in agents/settings.json, each with its
// reason) are left out. Critical, high and medium alerts have no limit, because a security problem does not wait behind
// others. Low ones get P3, and at most LOW_OPEN of them are open at once in a repository. plan() is pure (tested).
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools node tools/orchestrator/security-tickets.mjs [--dry-run]
import { all } from './gh.mjs';
import { builderOf, SETTINGS } from './settings.mjs';
import { inEvery, open } from './tickets.mjs';

export const LABEL = 'security';
const DAY = 86_400_000;
const MARK = /<!-- code-scanning:([^>]*) -->/;
const PRIORITY = { critical: 'P0', high: 'P1', error: 'P1', medium: 'P2', warning: 'P2' };
const ORDER = ['P0', 'P1', 'P2', 'P3'];
const priorityOf = (alert) => PRIORITY[alert.severity] ?? 'P3';
/** Open tickets of priority P3 at most at the same time. */
export const LOW_OPEN = 3;
/** The tool name of Scorecard in its alerts. */
export const SCORECARD = 'Scorecard';
export const ACCEPTED = SETTINGS.scorecardAccepted ?? {};

/** Numbers of the alerts a ticket was written for, from the marker in its body. */
export const alertsOf = (body) => (body?.match(MARK)?.[1] ?? '').split(',').filter(Boolean).map(Number);

/** Only what the ticket needs. */
export function fromGitHub(alert) {
  const { location, message } = alert.most_recent_instance;
  return {
    tool: alert.tool?.name ?? 'CodeQL', number: alert.number, rule: alert.rule.id, name: alert.rule.description ?? alert.rule.id,
    severity: alert.rule.security_severity_level ?? alert.rule.severity,
    file: location.path, line: location.start_line, message: message.text.replace(/\s+/g, ' ').slice(0, 300), url: alert.html_url,
  };
}

/**
 * @param {object} input now, alerts (open on main), tickets (earlier ones: { state, body, closedAt, labels }), kind of the
 *   repository, scannedAt: when Scorecard last looked at main.
 *   An alert that is still open a day after its ticket was closed gets a new ticket: the repair did not work. An alert
 *   of the weekly Scorecard also waits for a scan after the closing; before that it only shows the old state.
 * @returns {object[]} tickets to open now ({ title, body, labels }), the most serious first
 */
export function plan({ now, alerts, tickets, kind = 'other', scannedAt = now, accepted = ACCEPTED }) {
  const numbers = (which) => new Set(tickets.filter((t) => t.state === 'open' || which(t)).flatMap((t) => alertsOf(t.body)));
  const covered = numbers((t) => now - t.closedAt < DAY);
  const notScannedAgain = numbers((t) => t.closedAt >= scannedAt);
  const groups = new Map();
  for (const alert of alerts) {
    if (covered.has(alert.number)) continue;
    if (alert.tool === SCORECARD && (notScannedAgain.has(alert.number) || Object.hasOwn(accepted, alert.rule))) continue;
    groups.set(alert.rule, [...(groups.get(alert.rule) ?? []), alert]);
  }
  const planned = [...groups.values()].map((g) => toTicket(g, kind)).sort((a, b) => ORDER.indexOf(a.labels[2]) - ORDER.indexOf(b.labels[2]));
  let room = LOW_OPEN - tickets.filter((t) => t.state === 'open' && t.labels?.includes('P3')).length;
  return planned.filter((t) => t.labels[2] !== 'P3' || room-- > 0);
}

function toTicket(group, kind) {
  const [first] = group;
  const scorecard = first.tool === SCORECARD;
  const priority = ORDER.find((p) => group.some((a) => priorityOf(a) === p));
  return {
    title: `Security: ${first.name} (${first.rule})`.slice(0, 120),
    labels: [LABEL, 'type:bug', priority, `role:${builderOf(kind, group.map((a) => a.file).filter(Boolean))}`, 'agent:ready'],
    body: [
      '## Goal',
      `${scorecard ? 'OpenSSF Scorecard' : 'CodeQL'} reports ${group.length} open alert(s) of rule \`${first.rule}\` on \`main\`. Repair the cause.`,
      '',
      '## Alerts',
      ...group.map((a) => `- [Alert ${a.number}](${a.url}) \`${a.file}:${a.line}\` (${a.severity}): ${a.message}`),
      '',
      '## Suggested steps',
      scorecard
        ? `1. Read the explanation: https://github.com/ossf/scorecard/blob/main/docs/checks.md (the check \`${first.rule.replace(/ID$/, '')}\`).`
        : `1. Read the explanation: https://codeql.github.com/codeql-query-help/ (search for \`${first.rule}\`).`,
      ...(scorecard ? [] : ['2. Write a test with an input that shows the problem.']),
      `${scorecard ? 2 : 3}. Repair it, and look for the same pattern in other files.`,
      '',
      '## Acceptance criteria',
      '- [ ] Every alert above is repaired; none is dismissed or excluded from the analysis',
      ...(scorecard ? [] : ['- [ ] A test uses an input that failed before']),
      '- [ ] The same pattern is nowhere else in the repository',
      '',
      '## Where to look',
      ...[...new Set(group.map((a) => a.file))].map((f) => `- \`${f}\``),
      '',
      '## References',
      scorecard
        ? 'Scorecard runs weekly on `main`; the alerts close at its next run after the merge. A check we decide against goes with its reason into `scorecardAccepted` of `agents/settings.json` in the devtools.'
        : 'The check "CodeQL" on the pull request shows new alerts. The alerts above close by themselves after the merge.',
      '',
      `<!-- code-scanning:${group.map((a) => a.number).join(',')} -->`,
    ].join('\n'),
  };
}

/** GitHub offers this for public repositories; it answers 403 or 404 for others and before the first analysis. */
async function codeScanning(path) {
  try {
    return await all(`/{repo}/code-scanning/${path}`);
  } catch (error) {
    if (error.status === 404 || (error.status === 403 && /not enabled|advanced security|code security/i.test(error.message))) return null;
    throw error;
  }
}

if (process.argv[1]?.endsWith('security-tickets.mjs')) {
  await inEvery('Security', async ({ name, kind }) => {
    const alerts = await codeScanning('alerts?state=open&ref=refs/heads/main');
    if (!alerts) return console.log(`${name}: no code scanning`);
    const [analyses, tickets] = await Promise.all([codeScanning(`analyses?tool_name=${SCORECARD}&ref=refs/heads/main`), all(`/{repo}/issues?state=all&labels=${LABEL}`)]);
    const planned = plan({
      now: Date.now(), alerts: alerts.map(fromGitHub), kind,
      scannedAt: analyses?.[0] && Date.parse(analyses[0].created_at), // the newest is first; undefined when it never ran
      tickets: tickets.filter((t) => !t.pull_request).map((t) => ({ state: t.state, body: t.body, closedAt: Date.parse(t.closed_at), labels: t.labels.map((l) => l.name ?? l) })),
    });
    console.log(`${name}: ${alerts.length} open alerts, ${planned.length} new tickets`);
    await open(planned);
  });
}
