// Every update we refuse says why, what ends it and which ticket decided it, and Dependabot knows about it too.
import { read } from './lib.mjs';

const FILE = 'agents/held-updates.json';
const text = (v) => typeof v === 'string' && v.trim() !== '';

export function check(root) {
  const stored = read(root, FILE);
  if (stored === null) return { skipped: 'no held updates' };
  let holds;
  try { holds = JSON.parse(stored); } catch (error) { return { problems: [{ file: FILE, text: `is no JSON: ${error.message}` }], looked: 1 }; }
  if (!Array.isArray(holds)) return { problems: [{ file: FILE, text: 'must be a list' }], looked: 1 };
  const ignored = [...(read(root, '.github/dependabot.yml') ?? '').matchAll(/dependency-name:\s*['"]?([^'"\s#]+)/g)].map((m) => m[1]);
  const problems = [];
  for (const [i, hold] of holds.entries()) {
    const say = (t) => problems.push({ file: FILE, text: `${hold.name || `entry ${i + 1}`} ${t}` });
    for (const field of ['name', 'dependency', 'versions', 'reason']) if (!text(hold[field])) say(`needs "${field}"`);
    if (!(Number.isInteger(hold.ticket) && hold.ticket > 0)) say('needs "ticket", the number of the ticket that decided it');
    if (text(hold.dependency) && !ignored.includes(hold.dependency)) say(`is not under "ignore" in .github/dependabot.yml (${hold.dependency})`);
    const { date, release } = hold.until ?? {};
    if (!date && !release) say('needs "until": a date, or the release that ends it');
    if (date && Number.isNaN(Date.parse(date))) say(`has an unreadable date: ${date}`);
    if (release) {
      if (!/^[\w.-]+\/[\w.-]+$/.test(release.repository ?? '') || !/^\d/.test(release.from ?? '')) say('needs "repository" (owner/name) and "from" (a version) in "release"');
      if (Boolean(release.file) !== Boolean(release.contains || release.without)) say('needs "file" together with "contains" or "without"');
      for (const pattern of [release.contains, release.without]) try { new RegExp(pattern ?? ''); } catch { say(`has a pattern that cannot be read: ${pattern}`); }
    }
  }
  return { problems, looked: holds.length };
}
