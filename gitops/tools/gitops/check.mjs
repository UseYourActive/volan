// Checks what Argo CD would take from this repository. Usage: node tools/gitops/check.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { application, BY_HAND, ENVIRONMENTS, home, read, services } from './app.mjs';

const text = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');

/** Is this file what the script writes? Then nobody has changed a version by hand. */
export function written(root, environment, service) {
  const now = text(join(root, 'apps', environment, `${service}.yaml`));
  const { commit, images } = read(now);
  try {
    if (application({ ...home(root), environment, service, commit, images }) === now) return null;
    return 'differs from what tools/gitops/app.mjs writes; use that script';
  } catch (error) { return error.message; }
}

/** A file copied from another environment still names it. */
export function foreign(environment, content) {
  const others = ENVIRONMENTS.filter((e) => e !== environment).join('|');
  const m = new RegExp(`(?:apps|secrets|overlays)/(${others})\\b|namespace: "?[a-z0-9-]+-(${others})\\b`).exec(content);
  return m && `names ${m[1] ?? m[2]}`;
}

/** In a repository of the whole project what Argo CD takes stands next to this folder. */
export function lost(root, content) {
  const path = home(root).together && /^ {4}path: (\S+)$/m.exec(content)?.[1];
  return path && !existsSync(join(root, '..', path)) && `takes ${path}, which does not exist`;
}

export function run(root) {
  const problems = [];
  const say = (path, what) => what && problems.push(`${path}: ${what}`);
  for (const e of ENVIRONMENTS) {
    for (const name of BY_HAND) if (!existsSync(join(root, 'apps', e, `${name}.yaml`))) say(`apps/${e}/${name}.yaml`, 'is missing');
    for (const f of readdirSync(join(root, 'apps', e)).filter((x) => x.endsWith('.yaml'))) {
      const content = text(join(root, 'apps', e, f));
      say(`apps/${e}/${f}`, foreign(e, content));
      say(`apps/${e}/${f}`, lost(root, content));
    }
    say(`bootstrap/root-${e}.yaml`, foreign(e, text(join(root, 'bootstrap', `root-${e}.yaml`))));
    for (const s of services(root, e)) say(`apps/${e}/${s}.yaml`, written(root, e, s));
    if (e !== 'local') for (const f of readdirSync(join(root, 'secrets', e)).filter((x) => x.endsWith('.yaml'))) {
      const content = text(join(root, 'secrets', e, f));
      say(`secrets/${e}/${f}`, !/^sops:$/m.test(content) && 'is not encrypted: use tools/gitops/secret.mjs');
      say(`secrets/${e}/${f}`, foreign(e, content));
    }
    // Not every environment has an overlay for the sign-in yet.
    for (const path of [`monitoring/overlays/${e}`, `sign-in/overlays/${e}`].filter((x) => x.startsWith('monitoring/') || existsSync(join(root, x)))) {
      const built = spawnSync('kubectl', ['kustomize', path], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      say(path, built.status !== 0 && `cannot be built: ${(built.error?.message ?? built.stderr).trim().slice(0, 300)}`);
    }
  }
  for (const s of services(root, 'prod')) if (!services(root, 'test').includes(s)) say(`apps/prod/${s}.yaml`, 'does not run in test');
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = run(fileURLToPath(new URL('../../', import.meta.url)));
  for (const p of problems) console.error(p);
  console.log(problems.length ? `${problems.length} problems` : 'Argo CD can use everything in here.');
  process.exitCode = problems.length ? 1 : 0;
}
