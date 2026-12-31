// All repositories of the project, next to this one. A project in one repository only needs the second command.
//   node tools/local/repositories.mjs get          clones what is missing and brings the others up to date
//   node tools/local/repositories.mjs contracts    copies the offered contracts to the repositories that use them
// It never touches a folder with changes that are not committed, or that is on another branch than main.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { placeOf } from './plan.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PARTS, PROJECT } from '../orchestrator/settings.mjs';

const here = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const text = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const list = (folder) => (existsSync(folder) ? readdirSync(folder) : []);

/**
 * Copies of contracts that are no longer like the original. Contracts whose service is not here are left out.
 * @param {{ name: string, short: string, folder: string }[]} all
 */
export function oldCopies(all) {
  const offered = new Map(all.flatMap(({ name, folder }) => list(join(folder, 'api-management/offered'))
    .map((contract) => [contract, { name, path: join(folder, 'api-management/offered', contract, 'openapi.yaml') }])));
  return all.flatMap(({ name, folder }) => list(join(folder, 'api-management/used')).flatMap((contract) => {
    const from = offered.get(contract);
    const path = join(folder, 'api-management/used', contract, 'openapi.yaml');
    return from && existsSync(path) && text(path) !== text(from.path) ? [{ name, contract, from, path }] : [];
  }));
}

/** Whether a part is on this computer: a folder of this repository, or a repository of its own. */
export const isHere = (part, folder) => existsSync(part.repo && part.repo !== part.name ? folder : join(folder, '.git'));
export const neighbours = (parts = PARTS, root = here) => parts
  .map((p) => ({ ...p, folder: placeOf(p, root) })).filter((p) => isHere(p, p.folder));

function get() {
  if (PROJECT.repositories.some((r) => r.parts)) { console.log('The whole project is in this repository: git pull is enough.'); return 0; }
  const origin = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: here, encoding: 'utf8' }).trim();
  const git = (folder, ...args) => spawnSync('git', args, { cwd: folder, encoding: 'utf8' });
  let failed = 0;
  for (const { name } of PROJECT.repositories) {
    const folder = join(here, '..', name);
    let say;
    if (!existsSync(folder)) {
      const { status, stderr } = git(join(here, '..'), 'clone', '-q', origin.replace(/[^/]+$/, `${name}.git`), name);
      if (status === 0 && existsSync(join(folder, '.githooks'))) git(folder, 'config', 'core.hooksPath', '.githooks');
      say = status === 0 ? 'cloned' : `cannot be cloned: ${stderr.trim()}`;
      failed += status === 0 ? 0 : 1;
    } else if (git(folder, 'branch', '--show-current').stdout.trim() !== 'main') say = 'left alone: not on main';
    else if (git(folder, 'status', '--porcelain').stdout) say = 'left alone: it has changes';
    else {
      const { status, stderr } = git(folder, 'pull', '-q', '--ff-only');
      say = status === 0 ? 'up to date' : `cannot be brought up to date: ${stderr.trim()}`;
      failed += status === 0 ? 0 : 1;
    }
    console.log(`${name.padEnd(36)} ${say}`);
  }
  return failed ? 1 : 0;
}

function contracts() {
  const old = oldCopies(neighbours());
  for (const { name, contract, from, path } of old) {
    writeFileSync(path, text(from.path));
    console.log(`${name}: ${contract} is now like in ${from.name}`);
  }
  if (!old.length) console.log('Every copy is like its original.');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const commands = { get, contracts };
  const command = commands[process.argv[2]];
  if (!command) console.error(`Use one of: ${Object.keys(commands).join(', ')}`);
  process.exitCode = command ? command() : 2;
}
