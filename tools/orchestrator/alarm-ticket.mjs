// An alarm of the cluster becomes a ticket: in the repository of the service it names, else in gitops. While that ticket is
// open the same alarm only adds a comment, at most one an hour. The words come from outside, so only known fields are taken.
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools ALARM=<json> node tools/orchestrator/alarm-ticket.mjs [--dry-run]
import { pathToFileURL } from 'node:url';
import { all, api, inRepo } from './gh.mjs';
import { deployed, shortName } from './deploy.mjs';
import { PARTS } from './settings.mjs';
import { dryRun, open } from './tickets.mjs';

const HOUR = 3_600_000;
const plain = (text, length) => String(text ?? '').replace(/[^\p{L}\p{N} .,:;()/%<>=_+-]/gu, ' ').replaceAll('<!--', '').trim().slice(0, length);

/** @returns {{ repository, mark, ticket, comment }} */
export function read(alarm, parts = PARTS) {
  const name = plain(alarm.name, 80);
  const environment = ['test', 'prod'].find((e) => e === alarm.environment);
  if (!name || !environment) throw new Error('An alarm needs a name and an environment');
  const service = deployed(parts).find((p) => shortName(p.name, parts) === alarm.service);
  const subject = service ? alarm.service : 'the cluster';
  const mark = `<!-- alarm:${environment}/${service ? alarm.service : '-'}/${name} -->`;
  const text = plain(alarm.text, 500);
  return {
    repository: (service ?? parts.find((p) => p.kind === 'gitops')).repo, mark, comment: `It rings again: ${text || name}`,
    ticket: {
      title: `Alarm in ${environment}: ${name} (${subject})`,
      labels: ['type:bug', environment === 'prod' ? 'P0' : 'P1', 'agent:ready', 'role:debugger'],
      body: [
        `## What happened\nThe alarm **${name}** rang in ${environment} for ${subject}.${service?.folder ? ` It is in \`${service.folder}/\`.` : ''}${text ? `\n\n> ${text}` : ''}`,
        `## First step\n${plain(alarm.step, 500) || 'Look at the logs of the time before it.'}\n\nWhen it began right after a deploy, revert that pull request in gitops first, and look for the reason afterwards.`,
        '## Acceptance criteria\n- [ ] The cause is written down here, not only the symptom\n- [ ] A test fails without the repair and passes with it\n- [ ] The alarm is quiet; it was not made less strict to reach that',
        mark,
      ].join('\n\n'),
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { repository, mark, ticket, comment } = read(JSON.parse(process.env.ALARM));
  await inRepo(repository, async () => {
    const known = (await all('/{repo}/issues?state=open&labels=type:bug')).find((i) => i.body?.includes(mark));
    if (!known) return open([ticket]);
    if (dryRun || Date.now() - Date.parse(known.updated_at) < HOUR) return console.log(`#${known.number} is open already`);
    await api(`/{repo}/issues/${known.number}/comments`, { method: 'POST', body: { body: comment } });
  });
}
