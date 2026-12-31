// Software that never takes the next long-term version becomes legacy. This looks once a day whether Java, Quarkus or
// Angular (`longTerm` in agents/settings.json) has a newer long-term version than we use, or ours is about to end, and
// writes one idea for it: the ticket writer makes an epic with tickets of it. plan() is pure (tested).
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools node tools/orchestrator/long-term.mjs [--dry-run]
import { all, api, inRepo } from './gh.mjs';
import { compare } from './patch-notes.mjs';
import { EPICS_IN, PARTS, pathIn, SETTINGS } from './settings.mjs';
import { open } from './tickets.mjs';

const DAY = 86_400_000;
/** Libraries need time to follow, so a new long-term version is no work on its first day. */
const SETTLED = 60 * DAY;
/** So long before the end of support the step has to begin. */
const BEFORE_END = 180 * DAY;
const mark = (name, version) => `<!-- long-term:${name} ${version} -->`;
const line = (version, cycle) => compare(version, cycle) === 0 || version.startsWith(`${cycle}.`);

/**
 * @param {object} input now, name (Java), used ([{ repo, version }]), releases (endoflife.date: { name, isLts, releaseDate,
 *   ltsFrom, eolFrom }), everyVersion (Angular supports each major version for a while and calls none long-term), ideas (bodies of earlier ones)
 * @returns {{ title, labels, body }|null}
 */
export function plan({ now, name, used, releases, everyVersion = false, ideas = [] }) {
  if (!used.length) return null;
  const ready = releases.filter((r) => (everyVersion || r.isLts) && now - Date.parse(r.ltsFrom ?? r.releaseDate) >= SETTLED)
    .sort((a, b) => compare(b.name, a.name))[0];
  const behind = ready ? used.filter((u) => compare(u.version, ready.name) < 0 && !line(u.version, ready.name)) : [];
  if (!behind.length || ideas.some((body) => body?.includes(mark(name, ready.name)))) return null;
  const oldest = [...behind].sort((a, b) => compare(a.version, b.version))[0];
  const end = releases.find((r) => line(oldest.version, r.name))?.eolFrom;
  const soon = end && Date.parse(end) - now < BEFORE_END;
  return {
    title: `Move to ${name} ${ready.name}`,
    labels: ['idea', soon ? 'P1' : 'P2'],
    body: [
      `## Idea\n${name} ${ready.name} is the newest ${everyVersion ? 'version' : 'long-term version'}. We should move to it, so that the product does not become legacy.`,
      `## What we use\n${used.map((u) => `- ${u.repo}: ${u.version}`).join('\n')}`,
      `## Why now\n${end ? `Support of ${name} ${oldest.version} ends on ${end}.` : `The end of support of ${name} ${oldest.version} is not known.`} It gets harder with every version in between.`,
      `## What it needs\nAn epic with tickets in every repository above. First one ticket that tries it in the shared library and one service: do all libraries we need support it? If one does not, hold the rest until it does (\`Not before:\` or \`Depends on:\`), and write down which. Then one repository after the other. Include images, pipelines and documents that name the version.`,
      mark(name, ready.name),
    ].join('\n\n'),
  };
}

/** The version a repository uses: the first match of `pattern` in `file`, or null. */
async function versionIn({ file, pattern }) {
  const stored = await api(`/{repo}/contents/${file}`, { allow: [404, 409] });
  return stored?.content ? new RegExp(pattern).exec(Buffer.from(stored.content, 'base64').toString())?.[1] ?? null : null;
}

if (process.argv[1]?.endsWith('long-term.mjs')) {
  const ideas = (await inRepo(EPICS_IN, () => all('/{repo}/issues?state=all&labels=idea'))).map((i) => i.body);
  for (const { name, product, everyVersion, where } of SETTINGS.longTerm ?? []) {
    try {
      const response = await fetch(`https://endoflife.date/api/v1/products/${product}`);
      if (!response.ok) throw new Error(`endoflife.date answers ${response.status} for ${product}`);
      const { result: { releases } } = await response.json();
      const used = (await Promise.all(PARTS.flatMap((part) => where.map((w) => inRepo(part.repo, async () => ({ repo: part.name, version: await versionIn({ ...w, file: pathIn(part, w.file) }) })))))).filter((u) => u.version);
      const idea = plan({ now: Date.now(), name, used, releases, everyVersion, ideas });
      console.log(`${name}: ${used.map((u) => `${u.repo} ${u.version}`).join(', ') || 'not used'}${idea ? '' : '; nothing to do'}`);
      if (idea) await inRepo(EPICS_IN, () => open([idea]));
    } catch (error) { // one product must not stop the others
      console.log(`::error::${name}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
