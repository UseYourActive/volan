// Makes the files for Kubernetes and the list for people from flags/<service>.json, and refuses flags that are not complete.
// Usage: node tools/flags/build.mjs [--check]     --check writes nothing and fails when a file is not up to date
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ENVIRONMENTS = ['local', 'test', 'prod'];
const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const FIELDS = ['purpose', 'ticket', 'kind', 'until', 'on'];
const isDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text ?? '') && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);

/** What is wrong with the flags of one service. An end date in the past is not: a switch must work on that day too. */
export function problems(flags) {
  const found = [];
  for (const [name, flag] of Object.entries(flags)) {
    const say = (text) => found.push(`${name}: ${text}`);
    if (!NAME.test(name)) say('a name has small letters, digits and single dashes');
    if (!flag.purpose?.trim()) say('"purpose" is missing: what does the flag switch, and when would somebody do it?');
    if (!/^[\w.-]+#\d+$/.test(flag.ticket ?? '')) say('"ticket" must look like shop-orders#12');
    if (!['temporary', 'permanent'].includes(flag.kind)) say('"kind" must be temporary or permanent');
    if (flag.kind === 'temporary' && !isDate(flag.until)) say('a temporary flag needs "until", a date like 2027-03-31');
    if (flag.kind === 'permanent' && flag.until) say('a permanent flag has no "until"');
    if (!Array.isArray(flag.on)) say(`"on" must be a list of ${ENVIRONMENTS.join(', ')}; it may be empty`);
    else for (const e of flag.on) if (!ENVIRONMENTS.includes(e)) say(`"on" names ${e}, which is no environment`);
    // Without this a misspelled "util" would be a flag without an end
    for (const field of Object.keys(flag)) if (!FIELDS.includes(field)) say(`"${field}" is not known`);
  }
  return found;
}

/** The format of flagd, which the services read. */
export const forService = (flags, environment) => `${JSON.stringify({
  flags: Object.fromEntries(Object.entries(flags).sort(([a], [b]) => a.localeCompare(b)).map(([name, f]) => [name, {
    state: 'ENABLED', variants: { on: true, off: false }, defaultVariant: f.on.includes(environment) ? 'on' : 'off',
    metadata: { purpose: f.purpose, ticket: f.ticket, kind: f.kind, ...(f.until ? { until: f.until } : {}) },
  }])),
}, null, 2)}\n`;

const cell = (text) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');

/** All files made from the flags: path to text. `all` maps a service to its flags. */
export function build(all, project) {
  const services = Object.keys(all).sort();
  const result = {};
  for (const environment of ENVIRONMENTS) {
    for (const service of services) result[`overlays/${environment}/${service}.json`] = forService(all[service], environment);
    result[`overlays/${environment}/kustomization.yaml`] = `# Made by tools/flags/build.mjs
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: ${project}-${environment}
# The name stays the same, so a switch reaches the running service without a restart.
generatorOptions: { disableNameSuffixHash: true }
configMapGenerator:
${services.map((s) => `  - { name: ${s}-flags, files: [flags.json=${s}.json] }\n`).join('')}`;
  }
  const rows = services.flatMap((s) => Object.entries(all[s]).sort(([a], [b]) => a.localeCompare(b))
    .map(([name, f]) => `| ${s} | \`${name}\` | ${cell(f.purpose)} | ${ENVIRONMENTS.map((e) => (f.on.includes(e) ? 'on' : 'off')).join(' | ')} | ${f.until ?? 'stays'} | ${f.ticket} |`));
  result['docs/flags.md'] = `# All flags

Made by \`tools/flags/build.mjs\`.

| Service | Flag | Purpose | ${ENVIRONMENTS.join(' | ')} | Until | Ticket |
| --- | --- | --- | ${ENVIRONMENTS.map(() => '---').join(' | ')} | --- | --- |
${rows.join('\n')}
`;
  return result;
}

const text = (path) => (existsSync(path) ? readFileSync(path, 'utf8').replaceAll('\r\n', '\n') : null);

export function run(root, { check = false } = {}) {
  const { project } = JSON.parse(readFileSync(join(root, 'project.json'), 'utf8'));
  const all = {};
  const wrong = [];
  for (const file of readdirSync(join(root, 'flags')).filter((f) => f.endsWith('.json'))) {
    const service = file.slice(0, -5);
    try {
      all[service] = JSON.parse(readFileSync(join(root, 'flags', file), 'utf8'));
      wrong.push(...problems(all[service]).map((p) => `flags/${file}: ${p}`));
    } catch (error) { wrong.push(`flags/${file}: ${error.message}`); }
  }
  if (wrong.length) return wrong;
  const made = build(all, project);
  const old = ENVIRONMENTS.flatMap((e) => (existsSync(join(root, 'overlays', e)) ? readdirSync(join(root, 'overlays', e)).map((f) => `overlays/${e}/${f}`) : []))
    .filter((path) => !(path in made));
  const changed = Object.keys(made).filter((path) => text(join(root, path)) !== made[path]);
  if (check) return [...changed, ...old].map((path) => `${path} is not up to date: run node tools/flags/build.mjs`);
  for (const path of old) rmSync(join(root, path));
  for (const path of changed) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), made[path]);
  }
  return [];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const wrong = run(process.cwd(), { check: process.argv.includes('--check') });
  for (const w of wrong) console.error(w);
  console.log(wrong.length ? `${wrong.length} problems` : 'The flags are complete and everything made from them is up to date.');
  process.exitCode = wrong.length ? 1 : 0;
}
