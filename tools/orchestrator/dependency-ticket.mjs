// Turns the verdict of the dependency analyst into a ticket in the repository of the update, and merges a safe update once
// its checks are green. Runs in dependency-analysis.yml.
import { all, api, mergeWhenGreen, repoName } from './gh.mjs';
import { createIssue } from './fields.mjs';
import { ideas, reportBody } from './dependency-report.mjs';
import { withoutAttribution } from './run-result.mjs';
import { builderOf, kindOf } from './settings.mjs';
import { analysisComment, analysisIn, versionsOf } from './updates.mjs';

const { PR: pr } = process.env;
const analysis = JSON.parse(withoutAttribution(process.env.RESULT));
const { verdict, title } = analysis;
const safe = verdict === 'safe';
const pull = await api(`/{repo}/pulls/${pr}`);
const sha = process.env.HEAD_SHA || pull.head.sha; // the commit that was analysed
const changed = (await all(`/{repo}/pulls/${pr}/files`)).map((f) => f.filename);
const held = verdict === 'reject' && Boolean(analysis.hold);
const work = verdict === 'needs-changes' || held;
const labels = ['type:dependency', analysis.security ? 'P0' : 'P2', ...(work ? ['agent:ready', `role:${builderOf(kindOf(repoName()), changed)}`] : [])];
const next = {
  safe: `Merges by itself once CI is green: #${pr}.`,
  'needs-changes': `Apply the update together with the changes above in this ticket's PR, then close #${pr}.`,
  reject: held
    ? `Not now. #${pr} was closed. This ticket is opened again when the reason is gone.`
    : `Not recommended. #${pr} was closed; Dependabot offers the next version.`,
}[verdict];
const text = { title: `[deps] ${title}`.slice(0, 200), labels, body: reportBody(analysis, next).slice(0, 65_000) };

// A repeated analysis updates its ticket instead of adding another one.
const known = analysisIn(await all(`/{repo}/issues/${pr}/comments`), process.env.AGENT_BOT)?.ticket;
const issue = known
  ? await api(`/{repo}/issues/${known}`, { method: 'PATCH', body: { ...text, state: 'open' } })
  : await createIssue(text);
await api(`/{repo}/issues/${pr}/comments`, { method: 'POST', body: { body: analysisComment({ ticket: issue.number, verdict, versions: versionsOf(pull) }) } });

const titles = new Set((await all('/{repo}/issues?state=all')).map((i) => i.title));
for (const idea of ideas(analysis, issue.number)) {
  if (!titles.has(idea.title)) await createIssue(idea);
}

if (safe) {
  await mergeWhenGreen({ number: pr, id: pull.node_id, sha });
  await api(`/{repo}/issues/${issue.number}`, { method: 'PATCH', body: { state: 'closed' } });
} else if (verdict === 'reject') {
  await api(`/{repo}/pulls/${pr}`, { method: 'PATCH', body: { state: 'closed' } });
  // With a hold there is still something to do: its entry
  if (!held) await api(`/{repo}/issues/${issue.number}`, { method: 'PATCH', body: { state: 'closed', state_reason: 'not_planned' } });
}
