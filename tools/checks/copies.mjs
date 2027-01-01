// A copy of an offered contract is like its original. An old one hides what changed from those who build the clients.
// It looks at all copies each time, without a base branch, so it also finds an old one that is on main already.
import { existsSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { oldCopies } from '../local/repositories.mjs';
import { partsIn } from './lib.mjs';

const list = (folder) => (existsSync(folder) ? readdirSync(folder) : []);

// No IN_PARTS: the original and its copy are in different parts, so this runs once, from the root.
export function check(root) {
  const parts = partsIn(root).map(({ name, folder }) => ({ name, folder: join(root, folder) }));
  if (!parts.length) return { skipped: 'no parts in folders of this repository (agents/repositories.json)' };
  const old = oldCopies(parts);
  const offered = new Set(parts.flatMap(({ folder }) => list(join(folder, 'api-management/offered'))));
  const looked = parts.flatMap(({ folder }) => list(join(folder, 'api-management/used'))
    .filter((contract) => offered.has(contract) && existsSync(join(folder, 'api-management/used', contract, 'openapi.yaml')))).length;
  if (!looked) return { skipped: 'no copy of an offered contract' };
  const fromRoot = (path) => relative(root, path).replaceAll('\\', '/');
  const problems = old.map(({ from, path }) => ({
    file: fromRoot(path),
    text: `is not like its original ${fromRoot(from.path)}. Renew it with: node tools/local/repositories.mjs contracts`,
  }));
  return { problems, looked };
}
