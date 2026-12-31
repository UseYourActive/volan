// Compares the model with the real parts of the project: does it show every service, and every contract one of them uses?
// The parts are folders of this repository, or repositories next to it. The devtools run it every day with the whole project.
// Usage: node tools/site/compare.mjs [folder with the repositories]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Kinds of repositories that run, and so belong into the model. */
const RUN = ['business-service', 'web', 'api-gateway', 'feature-flags'];

/**
 * @param {{ repositories: Set<string>, relations: Set<string> }} model relations as "from to", between names of repositories
 * @param {{ name: string, kind: string, used: string[], offered: string[] }[]} real names of contracts such as orders-v1
 */
export function differences(model, real) {
  const running = real.filter((r) => RUN.includes(r.kind));
  const project = real.find((r) => r.kind === 'devtools').name.replace(/devtools$/, '');
  const found = [];
  for (const { name, used } of running) {
    if (!model.repositories.has(name)) { found.push(`${name} runs, but the model does not show it`); continue; }
    for (const contract of used) {
      // A contract that none of ours offers belongs to somebody else, who carries its name in the model
      const to = real.find((r) => r.offered.includes(contract))?.name ?? project + contract.replace(/-v\d+$/, '');
      if (!model.repositories.has(to)) found.push(`${name} uses the contract ${contract}, but the model does not show ${to}`);
      else if (!model.relations.has(`${name} ${to}`)) found.push(`${name} uses the contract ${contract}, but the model has no relation from it to ${to}`);
    }
  }
  for (const name of model.repositories) {
    const known = real.find((r) => r.name === name);
    // A service of somebody else says so in the model, with "external"
    if (!known && !model.external.has(name)) found.push(`the model shows ${name}, but the project has no such part`);
  }
  return found;
}

/** What the model says, from the export of LikeC4: an element stands for a repository when its metadata names one. */
export function readModel({ elements, relations }) {
  const all = Object.values(elements);
  const repository = (id) => elements[id]?.metadata?.repository ?? (id.includes('.') ? repository(id.slice(0, id.lastIndexOf('.'))) : undefined);
  const end = (value) => (typeof value === 'string' ? value : value.model);
  return {
    repositories: new Set(all.map((e) => e.metadata?.repository).filter(Boolean)),
    external: new Set(all.filter((e) => e.kind === 'external').map((e) => e.metadata?.repository).filter(Boolean)),
    relations: new Set(Object.values(relations).map((r) => `${repository(end(r.source))} ${repository(end(r.target))}`)),
  };
}

function main(folder) {
  const { project } = JSON.parse(readFileSync('project.json', 'utf8'));
  const list = ['agents/repositories.json', join(folder, `${project}-devtools/agents/repositories.json`)].find((f) => existsSync(f));
  // Parts of one repository say in which folder they stand
  const parts = JSON.parse(readFileSync(list, 'utf8')).repositories.flatMap((r) => (r.parts ?? [r]).map((p) => ({ ...p, home: r.parts ? p.folder : join(folder, p.name) })));
  const real = parts.map((r) => {
    const contracts = (side) => {
      const path = join(r.home, 'api-management', side);
      return existsSync(path) ? readdirSync(path).filter((f) => /-v\d+$/.test(f)) : [];
    };
    return { ...r, used: contracts('used'), offered: contracts('offered') };
  });
  const require = createRequire(import.meta.url);
  const home = dirname(require.resolve('likec4/package.json'));
  const { bin } = JSON.parse(readFileSync(join(home, 'package.json'), 'utf8'));
  const out = resolve('.run/model.json');
  mkdirSync('.run', { recursive: true });
  execFileSync(process.execPath, [join(home, typeof bin === 'string' ? bin : bin.likec4), 'export', 'json', 'docs/architecture', '--skip-layout', '-o', out], { stdio: ['ignore', 'ignore', 'inherit'] });
  const exported = JSON.parse(readFileSync(out, 'utf8'));
  const found = differences(readModel(Array.isArray(exported) ? exported[0] : exported), real);
  for (const text of found) console.error(text);
  console.log(found.length ? `${found.length} differences. Change docs/architecture/model.c4, or the service` : `The model shows what there is: ${parts.length} parts compared`);
  return found.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(resolve(process.argv[2] ?? '..'));
