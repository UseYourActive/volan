// A switch for a new function is meant to disappear. Two weeks before the day in `until` this opens the ticket that
// removes it, in the repository of its service. plan() is pure (tested).
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools node tools/orchestrator/flag-tickets.mjs [--dry-run]
import { pathToFileURL } from 'node:url';
import { all, api, inRepo } from './gh.mjs';
import { shortName } from './deploy.mjs';
import { PARTS, pathIn } from './settings.mjs';
import { open } from './tickets.mjs';

const SOON = 14 * 86_400_000;
const mark = (service, flag) => `<!-- flag:${service}/${flag} -->`;

/** @param {object} input now, service, flags (the file of the service), bodies (of its open tickets) */
export function plan({ now, service, flags, bodies }) {
  return Object.entries(flags).filter(([flag, { until }]) => until && Date.parse(until) - now < SOON && !bodies.some((b) => b?.includes(mark(service, flag))))
    .map(([flag, { until, purpose }]) => ({
      title: `Remove the switch ${flag}`,
      labels: ['type:feature', 'agent:ready', Date.parse(until) < now ? 'P1' : 'P2'],
      body: [
        `## What\nThe switch \`${flag}\` (${purpose}) was made to last until ${until}.`,
        '## Acceptance criteria\n- [ ] The code behaves as with the switch in the state that production has now; the other way and its tests are gone\n- [ ] The switch is removed from the repository feature-flags, after this version runs in production\n- [ ] Or, if it is still needed: a new date with the reason, in feature-flags',
        mark(service, flag),
      ].join('\n\n'),
    }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const source = PARTS.find((p) => p.kind === 'feature-flags');
  if (!source) console.log('The project has no feature flags');
  for (const { name, repo } of source ? PARTS.filter((p) => ['business-service', 'web'].includes(p.kind)) : []) {
    const service = shortName(name);
    const stored = await inRepo(source.repo, () => api(`/{repo}/contents/${pathIn(source, `flags/${service}.json`)}`, { allow: [404] }));
    if (!stored) continue;
    const flags = JSON.parse(Buffer.from(stored.content, 'base64').toString());
    await inRepo(repo, async () => open(plan({ now: Date.now(), service, flags, bodies: (await all('/{repo}/issues?state=open')).map((i) => i.body) })));
  }
}
