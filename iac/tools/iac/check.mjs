// Finds the mistakes that no tool of Terraform sees, above all a copied folder that still points to the state of another
// environment: applying it would change that one.
// Usage: node tools/iac/check.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { states } from './terraform.mjs';

/** @param {string} state environment/module @param {string} text its main.tf */
export function problems(state, text) {
  const [environment, module] = state.split('/');
  const found = [];
  const say = (t) => found.push(`environments/${state}/main.tf: ${t}`);
  const backend = /backend "s3" \{([\s\S]*?)\n {2}\}/.exec(text)?.[1];
  if (environment === 'local') {
    if (backend) say('the local environment must not use a state in the cloud');
    if (!/endpoints \{/.test(text)) say('without endpoints the local environment would change the real cloud');
    return found;
  }
  if (!backend) { say('needs a state in the cloud (backend "s3"), or only one computer knows what exists'); return found; }
  const bucket = /bucket\s*=\s*"([^"]+)"/.exec(backend)?.[1] ?? '';
  const key = /key\s*=\s*"([^"]+)"/.exec(backend)?.[1];
  if (!bucket.endsWith(`-${environment}-terraform-state`)) say(`the state is in ${bucket}, which is not the one of ${environment}`);
  if (key !== `${module}.tfstate`) say(`the state is called ${key}, and must be ${module}.tfstate`);
  if (!/use_lockfile\s*=\s*true/.test(backend)) say('needs use_lockfile = true, or two runs at once break the state');
  for (const [, name, value] of text.matchAll(/^\s*(environment|bucket)\s*=\s*"([^"]+)"/gm)) {
    if (name === 'environment' && value !== environment) say(`names the environment ${value}`);
    if (name === 'bucket' && !value.endsWith(`-${environment}-terraform-state`)) say(`reads the state in ${value}`);
  }
  for (const [, name] of text.matchAll(/^resource "(\w+)"/gm)) say(`makes ${name} itself: resources belong into modules/, so that every environment gets the same`);
  return found;
}

export function run(root) {
  const all = states(root);
  const found = all.flatMap((s) => problems(s, readFileSync(join(root, 'environments', s, 'main.tf'), 'utf8').replaceAll('\r\n', '\n')));
  const of = (environment) => all.filter((s) => s.startsWith(`${environment}/`)).map((s) => s.split('/')[1]);
  for (const module of of('prod')) if (!of('test').includes(module)) found.push(`environments/prod/${module}: is not in test, so nobody would have tried it`);
  return { found, looked: all.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { found, looked } = run(fileURLToPath(new URL('../../', import.meta.url)));
  for (const f of found) console.error(f);
  console.log(`${looked} states looked at, ${found.length} problems`);
  process.exitCode = found.length ? 1 : 0;
}
