// Some updates are held back for a reason that can disappear (agents/held-updates.json in the repository that uses the
// library). This looks at the reasons in every repository and opens the ticket again when one is gone. gone() is pure (tested).
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools node tools/orchestrator/held-updates.mjs [--dry-run]
import { all, api, setLabels } from './gh.mjs';
import { compare } from './patch-notes.mjs';
import { dryRun, inEvery } from './tickets.mjs';

const MARK = '<!-- held-update -->';
const major = (version) => Number(/\d+/.exec(version)?.[0]);

/**
 * Whether the reason is gone: { key, text }, else null. `until` is a date, or a release of another project, on wish only
 * one whose `file` contains a text, or is without it.
 * @param {object} until { date } or { release: { repository, from, file, contains, without } }
 * @param {object} found now (ms), releases ({ version, text: of the file or null }), the newest of each major version
 */
export function gone(until, { now, releases = [] }) {
  if (until.date && now >= Date.parse(until.date)) return { key: until.date, text: `It is ${until.date}, the day to look at it again.` };
  if (!until.release) return null;
  const { repository, from, file, contains, without } = until.release;
  const fits = releases.find((r) => compare(r.version, from) >= 0
    && (!file || (r.text !== null && (!contains || new RegExp(contains).test(r.text)) && (!without || !new RegExp(without).test(r.text)))));
  if (!fits) return null;
  const why = [contains && `contains \`${contains}\``, without && `no longer contains \`${without}\``].filter(Boolean).join(' and ');
  return { key: fits.version, text: `${repository} ${fits.version} is there${file ? `, and its \`${file}\` ${why}` : ''}.` };
}

/** The newest final release of every major version from `from` on. */
export function newest(tags, from) {
  const versions = tags.map((tag) => ({ tag, version: /^\D*(\d+(?:\.\d+)+)$/.exec(tag)?.[1] })).filter((t) => t.version && compare(t.version, from) >= 0);
  versions.sort((a, b) => compare(b.version, a.version));
  return versions.filter((v, i) => versions.findIndex((w) => major(w.version) === major(v.version)) === i);
}

export function reopenText(hold, { key, text }, others) {
  return [
    MARK,
    `**The reason for holding back ${hold.name} is gone** (${key}). ${text}`,
    `The reason was: ${hold.reason}`,
    '## What to do\n'
      + '1. Decide again, with the release notes and how we use it today.\n'
      + '2. If we update: make the change, and remove the entry from `agents/held-updates.json` and `.github/dependabot.yml`.\n'
      + '3. If we still wait: write the new reason and what ends it into both files.',
    ...(others.length ? [`## Decide together with\n${others.map((x) => `- #${x.ticket} ${x.name}: ${x.reason}`).join('\n')}`] : []),
  ].join('\n\n');
}

async function releasesFor({ repository, from, file }) {
  const tags = (await all(`/repos/${repository}/releases`)).filter((r) => !r.prerelease && !r.draft).map((r) => r.tag_name);
  return Promise.all(newest(tags, from).map(async ({ tag, version }) => {
    if (!file) return { version, text: null };
    const response = await fetch(`https://raw.githubusercontent.com/${repository}/${tag}/${file}`);
    // A moved file gives no answer instead of a wrong one
    if (!response.ok) console.log(`::warning::${repository} ${tag} has no ${file} any more: correct the hold in agents/held-updates.json`);
    return { version, text: response.ok ? await response.text() : null };
  }));
}

if (process.argv[1]?.endsWith('held-updates.mjs')) {
  await inEvery('Held updates', async ({ name }) => {
    const stored = await api('/{repo}/contents/agents/held-updates.json', { allow: [404] });
    const holds = stored ? JSON.parse(Buffer.from(stored.content, 'base64').toString()) : [];
    for (const hold of holds) {
      const { until = {} } = hold; // tools/checks/held.mjs of that repository asks for it
      const reason = gone(until, { now: Date.now(), releases: until.release ? await releasesFor(until.release) : [] });
      if (!reason) { console.log(`${name}, ${hold.name}: still waiting. ${hold.reason}`); continue; }
      const comments = await all(`/{repo}/issues/${hold.ticket}/comments`);
      if (comments.some((c) => c.body.startsWith(MARK) && c.body.includes(`(${reason.key})`))) { console.log(`${name}, ${hold.name}: already opened again for ${reason.key}`); continue; }
      console.log(`${name}, ${hold.name}: ${dryRun ? 'would open' : 'opens'} #${hold.ticket} again. ${reason.text}`);
      if (dryRun) continue;
      await api(`/{repo}/issues/${hold.ticket}`, { method: 'PATCH', body: { state: 'open' } });
      await setLabels(hold.ticket, { add: ['role:architect', 'agent:ready'] });
      // Last, because it says that all of this is done
      await api(`/{repo}/issues/${hold.ticket}/comments`, { method: 'POST', body: { body: reopenText(hold, reason, holds.filter((x) => x !== hold)) } });
    }
  });
}
