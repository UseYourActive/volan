// Compares the connections that all copies of a service may open, also during a deploy, with what PostgreSQL gives.
// Looks at each service alone, and at its default data source only. Reads files only, never a cluster or a database.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { files, read } from './lib.mjs';

/**
 * PostgreSQL gives 97 connections to users that are no administrators: max_connections is 100, and 3 are reserved.
 * The rest is for the job that changes the tables, for copies that are still stopping (Kubernetes does not count them
 * in maxSurge), and for a person who looks for a fault.
 */
const LIMIT = 60;
const SETTINGS = 'app/src/main/resources/application.properties';
const POOL = 'quarkus.datasource.jdbc.max-size';

// Where an installation puts kubectl. The list is fixed, and /usr/local/bin is left out, for the reason in actionlint.mjs.
export const PLACES = process.platform === 'win32'
  ? [String.raw`C:\Program Files\Docker\Docker\resources\bin\kubectl.exe`]
  : ['/usr/bin/kubectl', '/snap/bin/kubectl', '/opt/homebrew/bin/kubectl', '/Applications/Docker.app/Contents/Resources/bin/kubectl'];

/** Starts kubectl in a folder, from the first place that has it. */
export function kubectl(args, cwd, places = PLACES) {
  const program = places.find((p) => existsSync(p));
  if (!program) throw new Error(`kubectl not found as ${places.join(' or ')}`);
  const run = spawnSync(program, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (run.error) throw new Error(`kubectl does not start: ${run.error.message}`);
  return run;
}

/** One line as { profiles, name, value }. Between name and value stands "=", ":" or only a space. */
function settingIn(line) {
  const profile = /^%\{?([\w,-]+)\}?\./.exec(line);
  const text = line.slice(profile?.[0].length ?? 0);
  const end = text.search(/[=:\s]/);
  const name = end < 0 ? text : text.slice(0, end);
  const value = text.slice(name.length).trim().replace(/^[=:]/, '').trim();
  return { profiles: profile?.[1].split(',') ?? [], name, value };
}

/** The settings as { profiles, name, value, line }, without comments and empty lines. */
const settingsIn = (text) => text.split('\n').map((line, i) => ({ ...settingIn(line.trim()), line: i + 1 }))
  .filter((s) => s.name && !/^[#!]/.test(s.name));

/** The largest pool that a running copy can have. Lines only for tests and development do not count. */
function poolIn(settings) {
  const lines = settings.filter((s) => s.name === POOL && !(s.profiles.length && s.profiles.every((p) => ['test', 'dev'].includes(p))));
  if (!lines.length) return { problems: [{ file: SETTINGS, text: `${POOL} is missing, so nobody knows how many connections a copy opens` }] };
  const problems = lines.filter((s) => !/^[1-9]\d*$/.test(s.value))
    .map((s) => ({ file: SETTINGS, line: s.line, text: `${POOL} is "${s.value}", but has to be a whole number above 0` }));
  return { problems, pool: Math.max(...lines.map((s) => Number(s.value))) };
}

/** What stands behind a key, without quotes; undefined when the key is not there. */
const valueOf = (text, pattern) => pattern.exec(text)?.[1].replace(/^(["'])(.*)\1$/, '$2');
const whole = (value) => (/^\d+$/.test(value ?? '') ? Number(value) : Number.NaN);

/** The copies of a Deployment and those added during a deploy, from text that kubectl has put into its usual form. */
function copiesIn(yaml) {
  const documents = yaml.split(/^---$/m);
  const ofKind = (kind) => documents.filter((d) => new RegExp(`^kind: ${kind}$`, 'm').test(d));
  const deployments = ofKind('Deployment');
  if (deployments.length !== 1) return { problem: `has ${deployments.length} Deployments; the connections can only be counted for exactly one` };
  const [service] = deployments;
  const name = valueOf(service, /^metadata:\n(?: {2}.*\n)*? {2}name: (.+)$/m);
  const scaler = ofKind('HorizontalPodAutoscaler').find((d) => {
    const target = /^ {2}scaleTargetRef:\n((?: {4}.*\n?)+)/m.exec(d)?.[1] ?? '';
    return valueOf(target, /^ {4}kind: (.+)$/m) === 'Deployment' && valueOf(target, /^ {4}name: (.+)$/m) === name;
  });
  const copies = scaler ? whole(valueOf(scaler, /^ {2}maxReplicas: (.+)$/m)) : whole(valueOf(service, /^ {2}replicas: (.+)$/m) ?? '1');
  if (Number.isNaN(copies)) return { problem: `${name}: ${scaler ? 'maxReplicas of its autoscaler' : 'replicas'} is missing or no whole number` };
  const strategy = /^ {2}strategy:\n((?: {4}.*\n?)+)/m.exec(service)?.[1] ?? '';
  if (/^ {4}type: Recreate$/m.test(strategy)) return { name, copies, more: 0 };
  // Without a value Kubernetes takes 25 %
  const surge = valueOf(strategy, /^ {6}maxSurge: (.+)$/m) ?? '25%';
  const more = surge.endsWith('%') ? Math.ceil((copies * whole(surge.slice(0, -1))) / 100) : whole(surge);
  if (Number.isNaN(more)) return { problem: `${name}: maxSurge is "${surge}", which is neither a whole number nor a percentage` };
  return { name, copies, more };
}

/** Also looked at in every part, when the repository holds the whole project. */
export const IN_PARTS = true;

export function check(root) {
  const overlays = files(root, /^assembly-kubernetes\/overlays\/[^/]+\/kustomization\.yaml$/).map((f) => f.split('/')[2]);
  if (!overlays.length) return { skipped: 'no Kubernetes files' };
  const settings = settingsIn(read(root, SETTINGS) ?? '');
  if (!settings.some((s) => s.name.startsWith('quarkus.datasource.'))) return { skipped: 'no database' };
  const { pool, problems } = poolIn(settings);
  const poolIsKnown = !problems.length;
  for (const overlay of overlays) {
    const folder = `assembly-kubernetes/overlays/${overlay}`;
    const say = (text) => problems.push({ file: `${folder}/kustomization.yaml`, text });
    const built = kubectl(['kustomize', folder], root);
    if (built.status !== 0) { say(`cannot be built: ${built.stderr.trim().split('\n').at(-1).slice(0, 300)}`); continue; }
    const { problem, name, copies, more } = copiesIn(built.stdout);
    if (problem) { say(problem); continue; }
    const sum = (copies + more) * pool;
    if (poolIsKnown && !(sum <= LIMIT)) {
      say(`${overlay}: ${name} may open ${sum} connections to PostgreSQL, but at most ${LIMIT} are allowed: (${copies} + ${more} copies) x a pool of ${pool} (${POOL})`);
    }
  }
  return { problems, looked: overlays.length };
}
