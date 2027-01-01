// The whole project on this computer: Kubernetes with Argo CD, all services with the state of your folders (also what is
// not committed), the gateway, a database, an AWS, and OpenObserve.
//   node tools/local/cluster.mjs up            starts everything, or brings a running cluster to the state of your folders
//   node tools/local/cluster.mjs up --sign-in keycloak   the same with the real sign-in; "played" goes back. It is remembered
//   node tools/local/cluster.mjs test          the tests of all services through the gateway, and whether measuring and alarms work
//   node tools/local/cluster.mjs fill 200      that many made-up cars; the member with the most is called anna
//   node tools/local/cluster.mjs status        what runs, and what does not
//   node tools/local/cluster.mjs token anna    a token for a member; another role can stand behind the name
//   node tools/local/cluster.mjs down          removes the cluster and its data
// The parts of the project are folders of this repository, or repositories next to it (agents/repositories.json). One that is
// missing is left out.
// Needs Docker with about 5 GB of free memory, kubectl, Java and Maven, and for the client Node 24.15 or newer. The first start loads about 3 GB.
import { spawn, spawnSync } from 'node:child_process';
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PARTS } from '../orchestrator/settings.mjs';
import {
  ADMINISTRATOR, administratorJob, appIn, changed, chosenSignIn, clientSecrets, clientValues, endOf, firebaseOf, googleOf, handedOver, handsOver, keycloakDatabase, keycloakSecrets,
  providerDuring, providerIn, rememberedOf, repositories, runsHere, signInFiles, signInOf, standIns, tight, unready, unwell, withFirebase, without,
} from './plan.mjs';
import { isHere, neighbours, oldCopies } from './repositories.mjs';

const NAME = 'volan';
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const work = join(root, '.local', 'cluster');
const KEY = join(work, 'private-key.pem');
/** Which sign-in was chosen. It goes with the cluster. */
const CHOICE = join(work, 'sign-in');
const GOOGLE = join(root, '.local/google.json');
const FIREBASE = join(root, '.local/firebase.json');
const FIRST = Number(process.env.LOCAL_PORT ?? 8000);
export const PORTS = { gateway: [FIRST, 80], argocd: [FIRST + 1, 8001], openobserve: [FIRST + 2, 8002], aws: [FIRST + 3, 4566], signIn: [FIRST + 4, 8004], provider: [FIRST + 5, 8005] };
const at = (door) => `http://127.0.0.1:${PORTS[door][0]}`;
/** The text of a file, or undefined when it is not there. Asking first whether it is there would leave a moment in which that changes. */
export const textOf = (path) => {
  try { return readFileSync(path, 'utf8'); } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
};
const remembered = () => textOf(CHOICE)?.trim();
/** Values that never reach the screen, also not inside the message of another program. */
const hidden = [];
const K3S = 'rancher/k3s:v1.37.4-k3s1@sha256:df13d70f3ae9f8b4fc60516ef6c78d6f7da7367e41016611ed9a7f2e9b804f9a';
const K3D = {
  version: 'v5.9.0',
  // The checksums of the release stand here, so that a program somebody exchanged there does not start.
  files: {
    'win32-x64': ['k3d-windows-amd64.exe', '49d0b9c796f5b8ba6f58a1dd5469e8b7b34bf9b6ce9078633eedb2789680a034'],
    'linux-x64': ['k3d-linux-amd64', '06d8f25bc3a971c4eb29e0ff08429b180402db0f4dec838c9eac427e296800a0'],
    'linux-arm64': ['k3d-linux-arm64', '03cde5cf23e6e8e67de5a039ecf26e5b85aca82fba3e5d13dadf904cd218a250'],
    'darwin-x64': ['k3d-darwin-amd64', 'b4aabc37534f95b9c764e7823f2df923f50d57600837aa60a06266cce47db732'],
    'darwin-arm64': ['k3d-darwin-arm64', 'fe106541d5d0a3f18debcd4d432a16f8c0ce3e6ddc06f8fbb6f696a122313e00'],
  },
};
/** The number changes with the file, so a cluster never keeps an old one. */
const GIT = `${NAME}-local-git:${createHash('sha256').update(readFileSync(join(here, 'git.Dockerfile'))).digest('hex').slice(0, 12)}`;
const started = Date.now();
const say = (text) => console.log(`[${String(Math.round((Date.now() - started) / 1000)).padStart(3)} s] ${text}`);

/** Runs a program and gives back what it printed; its words are shown only when it fails. */
export function run(command, args, { cwd = root, input, env, allow = false } = {}) {
  return new Promise((done, fail) => {
    // These are .cmd files on Windows, which only start through a shell; their arguments are all written here.
    const shell = process.platform === 'win32' && ['mvn', 'npm'].includes(command);
    const child = spawn(command, shell ? args.map((a) => `"${a}"`) : args, { cwd, shell, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let all = '';
    child.stdout.on('data', (d) => { out += d; all += d; });
    child.stderr.on('data', (d) => { all += d; });
    child.stdin.on('error', () => {}); // it ended before it read everything; its own message says why
    child.stdin.end(input ?? '');
    child.on('error', (error) => fail(new Error(`${command} does not start: ${error.message}`)));
    child.on('close', (code) => (code && !allow ? fail(new Error(`${command} ${args.slice(0, 4).join(' ')} failed:\n${all.trim().slice(-2500)}`)) : done(allow ? { code, out: out.trim() } : out.trim())));
  });
}
const kubectl = (args, options) => run('kubectl', ['--context', `k3d-${NAME}`, ...args], options);
const apply = (yaml) => kubectl(['apply', '--server-side', '--force-conflicts', '-f', '-'], { input: yaml });

/** The program that makes the cluster. It is loaded once, compared with its checksum, and kept. */
async function k3d() {
  const [name, expected] = K3D.files[`${process.platform}-${process.arch}`] ?? [];
  if (!name) throw new Error(`There is no k3d for ${process.platform} ${process.arch}`);
  const path = join(homedir(), '.cache', 'k3d', K3D.version, name);
  if (existsSync(path)) return path;
  say(`Loading k3d ${K3D.version}`);
  const response = await fetch(`https://github.com/k3d-io/k3d/releases/download/${K3D.version}/${name}`);
  if (!response.ok) throw new Error(`k3d cannot be loaded: ${response.status}`);
  const program = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(program).digest('hex') !== expected) throw new Error('k3d is not the program it should be; nothing was started');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.new`, program);
  chmodSync(`${path}.new`, 0o755);
  renameSync(`${path}.new`, path);
  return path;
}

/** The text of a file that is made once, for this user only. When another run made it meanwhile, that one counts. */
export function once(path, make) {
  const there = textOf(path);
  if (there !== undefined) return there;
  mkdirSync(dirname(path), { recursive: true });
  try {
    writeFileSync(path, make(), { mode: 0o600, flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return textOf(path);
}

/** The key with which tokens are signed on this computer. It never leaves .local. */
function ownKey() {
  const key = createPublicKey(once(KEY, () => generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' })));
  return { pem: key.export({ type: 'spki', format: 'pem' }), jwks: JSON.stringify({ keys: [{ ...key.export({ format: 'jwk' }), kid: 'local', use: 'sig', alg: 'RS256' }] }) };
}

/** Whoever is here is invited, so everybody is a member. */
export function token(user, role = 'member', now = Math.floor(Date.now() / 1000)) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const text = `${part({ alg: 'RS256', typ: 'JWT', kid: 'local' })}.${part({
    iss: 'https://local-identity', aud: NAME, sub: user, preferred_username: user, iat: now, exp: now + 3600, realm_access: { roles: [role] },
  })}`;
  return `${text}.${sign('RSA-SHA256', Buffer.from(text), createPrivateKey(readFileSync(KEY))).toString('base64url')}`;
}

/** A copy of a repository as its folder is now, without touching the repository. */
async function copyOf(name, folder) {
  const to = join(work, 'work', name);
  const files = (await run('git', ['ls-files', '-z', '-co', '--exclude-standard'], { cwd: folder })).split('\0').filter((f) => f && existsSync(join(folder, f)));
  // What Terraform remembers of this cluster, or it would make everything again
  const memory = join(to, 'environments/local/messaging/terraform.tfstate');
  const state = textOf(memory);
  if (existsSync(to)) for (const entry of readdirSync(to)) if (entry !== '.git') rmSync(join(to, entry), { recursive: true, force: true });
  for (const f of new Set(files)) cpSync(join(folder, f), join(to, f));
  if (state) writeFileSync(memory, state);
  if (!existsSync(join(to, '.git'))) await run('git', ['init', '-q', '-b', 'main'], { cwd: to });
  return to;
}
/** Keeps the copy as a commit, which the cluster can read. Without a change it stays the commit it was. */
async function commit(name, folder) {
  const git = (...args) => run('git', ['-c', 'user.name=local', '-c', 'user.email=local@localhost', '-c', 'core.longpaths=true', '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], { cwd: folder });
  await git('add', '--all', '--force');
  if (await git('status', '--porcelain')) await git('commit', '-q', '-m', 'As the folder is now');
  const store = join(work, 'git', `${name}.git`);
  if (!existsSync(store)) await run('git', ['init', '-q', '--bare', '-b', 'main', store]);
  // Windows allows 260 characters otherwise. The folder is named: git may refuse a bare repository it only finds (safe.bareRepository).
  await run('git', ['--git-dir', store, 'config', 'core.longpaths', 'true']);
  await git('push', '-q', '--force', store, 'HEAD:main');
  return git('rev-parse', 'HEAD');
}

/** The libraries that stand in this repository. In repositories of their own they have versions, and Maven gets them. */
const libraries = () => neighbours().filter((p) => p.folder !== root && p.repo !== p.name && ['library', 'test-data'].includes(p.kind)).sort((a, b) => a.kind.localeCompare(b.kind));
/** Changes with every file of the libraries, so that a service is built again after a change of what it uses. */
async function markOfLibraries() {
  const mark = createHash('sha256');
  for (const { folder } of libraries()) {
    const files = (await run('git', ['ls-files', '-z', '-co', '--exclude-standard'], { cwd: folder })).split('\0').filter((f) => f && existsSync(join(folder, f))).sort();
    for (const f of files) mark.update(f).update(readFileSync(join(folder, f)));
  }
  return mark.digest('hex');
}
let installing;
const installLibraries = () => (installing ??= (async () => {
  for (const { short, name, folder } of libraries()) {
    say(`Building ${short ?? name} for the services`);
    await run('mvn', ['-B', '-ntp', '-q', 'install', '-DskipTests'], { cwd: folder });
  }
})());

async function images(all, tool) {
  const result = {};
  const have = new Set((await run('docker', ['images', '--format', '{{.Repository}}:{{.Tag}}'])).split('\n'));
  await run('docker', ['build', '-q', '-t', GIT, '-f', join(here, 'git.Dockerfile'), here]);
  const load = [GIT];
  for (const { name, folder, sha, kind } of all.filter((r) => ['business-service', 'web'].includes(r.kind))) { // one after the other: each already uses all processors
    const made = { app: `${NAME}-local/${name}:${sha}`, ...(kind === 'web' ? {} : { 'db-migration': `${NAME}-local/${name}-db-migration:${sha}` }) };
    if (!Object.values(made).every((i) => have.has(i))) {
      say(`Building ${name}`);
      if (kind === 'web') await run('docker', ['build', '-q', '-t', made.app, '.'], { cwd: folder });
      else {
        await installLibraries();
        await run('mvn', ['-B', '-ntp', '-q', 'package', '-DskipTests'], { cwd: folder });
        await Promise.all([run('docker', ['build', '-q', '-t', made.app, '-f', 'app/Dockerfile', '.'], { cwd: folder }), run('docker', ['build', '-q', '-t', made['db-migration'], 'db-migration'], { cwd: folder })]);
      }
    }
    load.push(...Object.values(made));
    result[name] = made;
  }
  const absent = async () => {
    const inside = await run('docker', ['exec', `k3d-${NAME}-server-0`, 'crictl', 'images', '-o', 'json']);
    return load.filter((i) => !inside.includes(`${i}"`));
  };
  // On a busy computer the stream into the cluster can break off; what did arrive is not sent again
  let missing = await absent();
  for (let attempt = 1; missing.length; attempt++) {
    say(`Giving ${missing.length} images to the cluster`);
    await run(tool, ['image', 'import', '--mode', 'direct', '-c', NAME, ...missing], { allow: attempt < 3 });
    missing = await absent();
    if (missing.length && attempt >= 3) throw new Error(`the cluster did not take ${missing.join(', ')}`);
  }
  // Every change makes new images; the ones before would fill the disk
  const old = [...have].filter((i) => i.startsWith(`${NAME}-local/`) && !load.includes(i));
  if (old.length) await run('docker', ['rmi', ...old], { allow: true });
  return result;
}

const list = (folder, pattern) => (existsSync(folder) ? readdirSync(folder).filter((f) => pattern.test(f)) : []);
const configMap = (namespace, name, data) => JSON.stringify({ apiVersion: 'v1', kind: 'ConfigMap', metadata: { namespace, name }, data });

/** The surroundings: what a cloud or somebody else would run. */
async function surroundings(all, { jwks }, signIn) {
  const services = all.filter((r) => r.kind === 'business-service');
  const init = Object.fromEntries(services.map((s) => [`${s.short}.sql`, join(s.folder, 'localdeployment/init.sql')]).filter(([, f]) => existsSync(f)).map(([n, f]) => [n, readFileSync(f, 'utf8')]));
  const mappings = Object.fromEntries(services.flatMap((s) => list(join(s.folder, 'localdeployment/stand-ins/mappings'), /\.json$/)
    .map((f) => [`${s.short}-${f}`, readFileSync(join(s.folder, 'localdeployment/stand-ins/mappings', f), 'utf8')])));
  mappings['alarms.json'] = JSON.stringify({ request: { method: 'POST', urlPath: '/ticket' }, response: { status: 204 } });
  const web = all.find((r) => r.kind === 'web');
  const used = [...services, ...(web ? [web] : [])].flatMap((s) => list(join(s.folder, 'api-management/used'), /-v\d+$/));
  await apply(readFileSync(join(here, 'manifests/namespaces.yaml'), 'utf8'));
  const played = standIns(used, all).map((name) => ({
    apiVersion: 'v1', kind: 'Service', metadata: { name, namespace: `${NAME}-local` }, spec: { selector: { app: 'stand-ins' }, ports: [{ port: 80, targetPort: 8080 }] },
  }));
  const maps = [configMap('data', 'postgres-init', init), configMap(`${NAME}-local`, 'stand-in-mappings', mappings), configMap(`${NAME}-local`, 'stand-in-files', { 'keys.json': jwks })];
  const mark = createHash('sha256').update(maps.join()).digest('hex').slice(0, 12);
  const before = await kubectl(['get', 'namespace', 'outside', '-o', 'jsonpath={.metadata.annotations.settings}']);
  // YAML first: when a text begins with JSON, kubectl takes all of it for JSON
  await apply([readFileSync(join(here, 'manifests/postgres.yaml'), 'utf8'), readFileSync(join(here, 'manifests/outside.yaml'), 'utf8').replace(`${NAME}-local-git:1`, GIT), ...maps, ...played.map((p) => JSON.stringify(p))].join('\n---\n'));
  if (signIn.kind === 'played') {
    await kubectl(['-n', `${NAME}-local`, 'delete', 'deployment/sign-in', 'service/sign-in', 'service/sign-in-browser', `job/${ADMINISTRATOR}`, `secret/${ADMINISTRATOR}`, '--ignore-not-found']); // Keycloak has the same door; its database stays
    if (web) await playedSignIn(web, { door: 'signIn', issuer: signIn.issuer });
  }
  if (before && before !== mark) await kubectl(['-n', `${NAME}-local`, 'rollout', 'restart', 'deployment/stand-ins']); // it reads its files only at the start
  await kubectl(['annotate', 'namespace', 'outside', `settings=${mark}`, '--overwrite']);
  // Said here by name: without the database a service only says that it does not start
  await Promise.all([['data', 'postgres'], ['outside', 'aws'], [`${NAME}-local`, 'stand-ins']].map(([namespace, name]) => kubectl(['-n', namespace, 'rollout', 'status', `deployment/${name}`, '--timeout=300s'])));
}

/** A page where a person chooses who to be: the sign-in itself, or Google for Keycloak. */
async function playedSignIn(web, { door, issuer }) {
  const program = readFileSync(join(web.folder, 'localdeployment/stand-ins/login.mjs'), 'utf8');
  const key = { apiVersion: 'v1', kind: 'Secret', metadata: { namespace: 'outside', name: 'sign-in-key' }, stringData: { 'private-key.pem': readFileSync(KEY, 'utf8') } };
  const settings = createHash('sha256').update(program + key.stringData['private-key.pem']).digest('hex').slice(0, 12); // a changed program starts anew
  const manifest = readFileSync(join(here, 'manifests/sign-in.yaml'), 'utf8').replace('SETTINGS', `"${settings}"`)
    .replace('PORT_OF_THE_BROWSER', PORTS[door][1]).replace('ADDRESS_OF_THE_BROWSER', at(door)).replace('ISSUER_OF_THE_TOKENS', issuer);
  await apply([manifest, configMap('outside', 'sign-in', { 'login.mjs': program }), JSON.stringify(key)].join('\n---\n'));
  await kubectl(['-n', 'outside', 'rollout', 'status', 'deployment/sign-in', '--timeout=180s']);
}

/** The two values of Google, or null when the provider is played. */
function googleHere() {
  const text = textOf(GOOGLE);
  const google = text === undefined ? null : googleOf(text);
  if (google) hidden.push(google.secret, google.id);
  return google;
}

/** What is needed to send messages through Google, or null when nothing is sent. */
function firebaseHere() {
  const text = textOf(FIREBASE);
  const firebase = text === undefined ? null : firebaseOf(text);
  // As it stands in JSON, where a line break is two characters, and as it is
  if (firebase) hidden.push(firebase.key, JSON.stringify(firebase.secret).slice(1, -1), firebase.secret);
  return firebase;
}

/** The key goes straight into the cluster, never into a copy of a repository. Argo CD does not know it and leaves it alone. */
async function giveFirebase(firebase) {
  const metadata = { name: 'garage-firebase', namespace: `${NAME}-local` };
  if (!firebase) return kubectl(['-n', metadata.namespace, 'delete', `secret/${metadata.name}`, '--ignore-not-found']);
  return apply(JSON.stringify({ apiVersion: 'v1', kind: 'Secret', metadata, stringData: { 'key.json': firebase.key } }));
}

/** The mark of the values that Keycloak got last, and its provider. They stand where its database is, because all go together. */
const MEMORY = { mark: 'sign-in-values', provider: 'sign-in-provider' };
const remember = (what) => kubectl(['annotate', 'namespace', 'data', ...Object.entries(what).map(([name, value]) => (value ? `${MEMORY[name]}=${value}` : `${MEMORY[name]}-`)), '--overwrite']);

/** Gives a Keycloak that has its realm already the values, with an administrator who is there only for this. */
async function handOver(wanted, last, { namespace, address, realm }) {
  const { giveValues } = await import(pathToFileURL(join(root, 'gitops/tools/sign-in/values.mjs')));
  const inside = (args, options) => kubectl(['-n', namespace, ...args], options);
  const clear = () => inside(['delete', `job/${ADMINISTRATOR}`, `secret/${ADMINISTRATOR}`, '--ignore-not-found', '--cascade=foreground', '--timeout=120s']);
  const admin = { id: `temporary-${randomBytes(6).toString('hex')}`, secret: randomBytes(24).toString('base64url') };
  hidden.push(admin.secret);
  say('Giving the sign-in its values');
  await remember({ mark: null }); // from here on nobody knows what it has, also when the file is changed back after an error
  await clear(); // of a run that was stopped
  let said;
  try {
    const job = JSON.parse(await inside(['create', '-o', 'json', '-f', '-'], { input: JSON.stringify(administratorJob(JSON.parse(await inside(['get', 'deployment', 'sign-in', '-o', 'json'])))) }));
    // The pod waits for its secret. It belongs to the Job, so that it goes with it also when nobody is left to remove it
    const ownerReferences = [{ apiVersion: 'batch/v1', kind: 'Job', name: ADMINISTRATOR, uid: job.metadata.uid }];
    await inside(['create', '-f', '-'], { input: JSON.stringify({ apiVersion: 'v1', kind: 'Secret', metadata: { name: ADMINISTRATOR, ownerReferences }, stringData: admin }) });
    for (const until = Date.now() + 330_000; ;) {
      const end = endOf(JSON.parse(await inside(['get', 'job', ADMINISTRATOR, '-o', 'json'])));
      if (end === 'Complete') break;
      if (end || Date.now() > until) {
        const { out } = await inside(['logs', `job/${ADMINISTRATOR}`, '--tail=10'], { allow: true });
        throw new Error(`The sign-in got no temporary administrator, so its values stay as they were. The next "up" tries again\n${out}`);
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    await remember({ provider: providerDuring(last, wanted.played) });
    said = await giveValues({ at: address, admin, realm, ...clientValues(wanted) });
  } catch (error) {
    await clear().catch((also) => { throw new Error(`${error.message}\n${also.message}`); });
    throw error;
  }
  await clear();
  say(handedOver(said, wanted.played, last));
}

/** The real sign-in, from the files of gitops. @returns the public key that signs its tokens */
async function keycloak(all, signIn, google) {
  const [gitops, web] = ['gitops', 'web'].map((kind) => all.find((r) => r.kind === kind));
  const namespace = `${NAME}-local`;
  // From the folder, not from the copy: these programs read files of the parts next to them
  const [{ played: withPlayed, settingsOf }, { appOf }, { signingKey }] = await Promise.all(['gitops/tools/sign-in/try.mjs', 'gitops/tools/sign-in/values.mjs', 'api-gateway/tools/gateway/build.mjs'].map((f) => import(pathToFileURL(join(root, f)))));
  const there = JSON.parse(await kubectl(['-n', namespace, 'get', 'secrets', '-o', 'json'])).items;
  const known = Object.fromEntries(there.map(({ metadata, data = {} }) => [metadata.name, Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Buffer.from(v, 'base64').toString('utf8')]))]));
  // Argo CD brings this one later. Another password until then would leave Keycloak and its database with two different ones
  const database = JSON.parse(readFileSync(join(gitops.folder, 'secrets/local.json'), 'utf8'))[`${namespace}/sign-in-db`];
  const wanted = { ...appIn((name) => readFileSync(join(gitops.copy, name), 'utf8'), { appOf, settingsOf }), ...keycloakSecrets({ ...(database && { 'sign-in-db': database }), ...known }, google, () => randomBytes(24).toString('base64url')) };
  const { secrets, played } = wanted;
  hidden.push(...clientSecrets(secrets));
  if (!database) hidden.push(secrets['sign-in-db'].password); // the one of gitops is public, and an ordinary word
  const realmFile = join(gitops.copy, 'sign-in/base/realm-volan.json');

  if (played) {
    if (!web) throw new Error('Without the client nobody plays Google: .local/google.json is needed');
    await playedSignIn(web, { door: 'provider', issuer: at('provider') });
    writeFileSync(realmFile, JSON.stringify(withPlayed(JSON.parse(readFileSync(realmFile, 'utf8')), at('provider'), `http://sign-in.outside:${PORTS.provider[1]}`), null, 2));
  } else await kubectl(['-n', 'outside', 'delete', 'deployment,service', 'sign-in', '--ignore-not-found']); // nobody chooses who to be beside the real Google

  const { annotations = {} } = JSON.parse(await kubectl(['get', 'namespace', 'data', '-o', 'json'])).metadata;
  const last = annotations[MEMORY.provider] ?? providerIn(known);
  if (last) await remember({ provider: last }); // before the secrets change, which say it in an older cluster
  await kubectl(['-n', 'data', 'exec', '-i', 'deployment/postgres', '--', 'psql', '-q', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'], { input: keycloakDatabase(secrets['sign-in-db']) });
  await apply(JSON.stringify({ apiVersion: 'v1', kind: 'List', items: Object.entries(secrets).map(([name, stringData]) => ({ apiVersion: 'v1', kind: 'Secret', metadata: { namespace, name }, stringData })) }));
  await apply(await run('kubectl', ['kustomize', 'sign-in/overlays/local'], { cwd: gitops.copy }));
  say('Waiting for Keycloak');
  await kubectl(['-n', namespace, 'rollout', 'status', 'deployment/sign-in', '--timeout=600s']);
  let key;
  for (const until = Date.now() + 120_000; ;) { // its door may still belong to the played sign-in for a moment
    try {
      const answer = await fetch(`${signIn.issuer}/protocol/openid-connect/certs`);
      if (answer.ok) {
        key = signingKey(await answer.json());
        break;
      }
      throw new Error(`it answers ${answer.status}`);
    } catch (error) {
      if (Date.now() > until) throw new Error(`Keycloak cannot be asked for its key at ${signIn.issuer}: ${error.message}`);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  if (handsOver(wanted, annotations[MEMORY.mark])) await handOver(wanted, last, { namespace, address: signIn.address, realm: JSON.parse(readFileSync(realmFile, 'utf8')) });
  await remember(rememberedOf(wanted)); // only now, so that a run that broke off is repeated
  return key;
}

/** The queues, with the same Terraform as in the cloud. */
async function cloud(all) {
  const iac = all.find((r) => r.kind === 'infrastructure');
  if (!iac) return say('No repository iac, so no queues');
  const terraform = (...args) => run(process.execPath, ['tools/iac/terraform.mjs', 'local/messaging', ...args], { cwd: iac.copy, env: { IAC_NETWORK: `k3d-${NAME}` } });
  await terraform('init', '-input=false', '-no-color');
  const out = await terraform('apply', '-input=false', '-no-color', '-auto-approve', '-var', `endpoint=http://k3d-${NAME}-server-0:4566`);
  say(`Queues and topics: ${/Resources: .*/.exec(out)?.[0] ?? 'ready'}`);
}

/** What only this computer has goes into the copy of gitops: versions, addresses and encrypted secrets. */
async function delivery(all, images) {
  const gitops = all.find((r) => r.kind === 'gitops');
  const tools = (file) => import(pathToFileURL(join(gitops.copy, 'tools/gitops', file)));
  const [app, secrets] = await Promise.all([tools('app.mjs'), tools('secret.mjs')]);
  app.alone(gitops.copy);
  const { base } = app.home(gitops.copy);
  const local = (text) => text.replaceAll(base, 'git://git.outside/');
  for (const r of all.filter((x) => x.sha && x !== gitops)) {
    app.set(gitops.copy, 'local', r.short, r.sha, images[r.name] ?? {});
  }
  const key = JSON.parse(once(join(work, 'age.json'), () => JSON.stringify(secrets.newKey())));
  const source = JSON.parse(readFileSync(join(gitops.copy, 'secrets/local.json'), 'utf8'));
  await Promise.all(Object.entries(source).filter(([path]) => path.includes('/')).map(async ([path, values]) => {
    const [namespace, name] = path.split('/');
    const text = secrets.secret(namespace, name, values);
    // Encrypting gives another text every time, so the old one stays while its values do
    const kept = join(work, 'secrets', `${createHash('sha256').update(text + key.publicKey).digest('hex')}.yaml`);
    once(kept, () => secrets.encrypt(text, key.publicKey));
    cpSync(kept, join(gitops.copy, 'secrets/local', `${name}.yaml`));
  }));
  for (const f of list(join(gitops.copy, 'apps/local'), /\.yaml$/)) {
    const path = join(gitops.copy, 'apps/local', f);
    writeFileSync(path, local(readFileSync(path, 'utf8')));
  }
  gitops.sha = await commit(gitops.name, gitops.copy);

  const manifests = local(await run('kubectl', ['kustomize', 'bootstrap/argocd/overlays/local'], { cwd: gitops.copy }));
  await run('kubectl', ['--context', `k3d-${NAME}`, 'create', 'namespace', 'argocd'], { allow: true });
  await apply(JSON.stringify({ apiVersion: 'v1', kind: 'Secret', metadata: { namespace: 'argocd', name: 'sops-age' }, stringData: { key: key.privateKey } }));
  // The first time the cluster does not know the kinds of Argo CD yet, which come with the same file
  for (let i = 0; ; i++) {
    try { await apply(manifests); break; } catch (error) {
      if (i === 5 || !/no matches for kind|not found/.test(error.message)) throw error;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  await kubectl(['-n', 'argocd', 'wait', '--for=condition=Available', 'deployment/argocd-repo-server', '--timeout=300s']);
  await apply(local(readFileSync(join(gitops.copy, 'bootstrap/root-local.yaml'), 'utf8')));
  // Otherwise it looks only every few seconds
  await kubectl(['-n', 'argocd', 'annotate', 'application', '--all', 'argocd.argoproj.io/refresh=normal', '--overwrite']);
}

const applications = async () => JSON.parse(await kubectl(['-n', 'argocd', 'get', 'applications', '-o', 'json'])).items;

async function settled(all) {
  const expected = all.filter((r) => r.sha && r.kind !== 'gitops').map((r) => ({ name: r.short, sha: r.sha }));
  const until = Date.now() + 10 * 60_000;
  let last = '';
  for (;;) {
    const waiting = unready(await applications(), expected);
    if (!waiting.length) return;
    const text = waiting.join('; ');
    if (text !== last) say(`Waiting for ${text}`);
    last = text;
    if (Date.now() > until) throw new Error(`Not everything runs after 10 minutes. Look at it with: node tools/local/cluster.mjs status\n${text}`);
    await new Promise((r) => setTimeout(r, 3000));
  }
}

async function up(...args) {
  const signIn = signInOf(chosenSignIn(args, remembered()), at('signIn'));
  const google = signIn.kind === 'keycloak' ? googleHere() : null; // before anything changes: with a wrong file everything stays as it runs
  const firebase = firebaseHere();
  if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) throw new Error('Docker does not answer. Is it running?');
  const all = repositories(PARTS, root, isHere);
  if (!all.some((r) => r.kind === 'gitops')) throw new Error(`${NAME}-gitops is missing: it says what runs`);
  const left = PARTS.filter((r) => runsHere(r) && !all.some((a) => a.name === r.name)).map((r) => r.name);
  if (left.length) say(`Not on this computer, so left out: ${left.join(', ')}`);
  const tool = await k3d();
  mkdirSync(join(work, 'git'), { recursive: true });
  const keys = ownKey();

  const clusters = JSON.parse(await run(tool, ['cluster', 'list', '-o', 'json']));
  const mine = clusters.find((c) => c.name === NAME);
  if (!mine) {
    // Docker Desktop on Windows keeps everything in one file there, which grows and never shrinks by itself
    const places = [root, join(process.env.LOCALAPPDATA ?? '', 'Docker/wsl/disk')].filter((p) => existsSync(p));
    const full = tight(places.map((place) => { const { bavail, bsize } = statfsSync(place); return { place, free: bavail * bsize }; }));
    if (full.length) throw new Error(`${full.join('\n')}\nMake room first, or move Docker to another disk (Docker Desktop, Settings, Resources, Advanced)`);
  }
  const creating = mine
    ? (mine.serversRunning ? null : run(tool, ['cluster', 'start', NAME, '--wait']))
    : run(tool, ['cluster', 'create', NAME, '--image', K3S, '--servers', '1', '--k3s-arg', '--disable=traefik@server:0',
      // Docker Desktop on Windows may still use version 1 of cgroups, with which the kubelet does not start by itself
      '--k3s-arg', '--kubelet-arg=fail-cgroupv1=false@server:0',
      // Kubernetes throws programs out when 10 % of the disk are left. On a computer those may be 100 GB
      '--k3s-arg', '--kubelet-arg=eviction-hard=imagefs.available<1%,nodefs.available<1%@server:0', '--volume', `${join(work, 'git')}:/repositories@server:0`,
      ...Object.values(PORTS).flatMap(([port, inside]) => ['--port', `127.0.0.1:${port}:${inside}@loadbalancer`]), '--wait', '--timeout', '180s']);
  if (creating) say(mine ? 'Starting the cluster again' : 'Making the cluster');
  if (mine) {
    await creating;
    const { out } = await kubectl(['-n', 'data', 'get', 'deployment', 'postgres', '-o', 'jsonpath={.spec.template.spec.volumes[?(@.name=="data")]}'], { allow: true });
    if (out.includes('emptyDir')) throw new Error('This cluster is from before its database had a disk that stays. Its cars cannot be moved: remove it with "node tools/local/cluster.mjs down", then start again');
  }
  writeFileSync(CHOICE, signIn.kind);
  say(`Sign-in: ${signIn.kind}`);

  // Meanwhile the copies: they need no cluster
  const copy = async (r, key) => {
    r.copy = await copyOf(r.name, r.folder);
    for (const [f, change] of Object.entries(signInFiles(r, signIn, { gateway: at('gateway'), key }))) {
      const path = join(r.copy, f);
      const text = textOf(path);
      if (text !== undefined) writeFileSync(path, change(text));
    }
    if (r.kind === 'business-service') {
      const path = join(r.copy, 'assembly-kubernetes/overlays/local/settings.env');
      const text = textOf(path);
      if (text !== undefined) writeFileSync(path, withFirebase(text, firebase));
    }
    if (r.kind === 'api-gateway') await run(process.execPath, ['tools/gateway/build.mjs'], { cwd: r.copy });
    if (r.kind === 'business-service' && libraries().length) writeFileSync(join(r.copy, '.libraries'), await markOfLibraries());
    if (changed(r)) r.sha = await commit(r.name, r.copy);
  };
  // Keycloak makes its key itself, so the gateway has to wait until it runs
  const waits = (r) => signIn.kind === 'keycloak' && r.kind === 'api-gateway';
  await Promise.all([creating, ...all.filter((r) => !waits(r)).map((r) => copy(r, keys.pem))]);

  const made = images(all, tool);
  const around = surroundings(all, keys, signIn);
  const last = signIn.kind === 'keycloak' ? around.then(() => keycloak(all, signIn, google)).then((key) => Promise.all(all.filter(waits).map((r) => copy(r, key)))) : null;
  await Promise.all([
    around.then(() => cloud(all)),
    // The key first: a service with its settings and without the key does not start
    Promise.all([made, last, around.then(() => giveFirebase(firebase))]).then(([m]) => delivery(all, m)),
  ]);
  await settled(all);
  say('Everything runs');
  await addresses();
}

async function addresses() {
  const real = remembered() === 'keycloak';
  console.log(`
  Client       http://127.0.0.1:${PORTS.gateway[0]}/app/ ${real ? 'only for invited people: node tools/sign-in/invite.mjs in gitops' : 'sign in as Anna, Ben or Sam, without a password'}
  Services     http://127.0.0.1:${PORTS.gateway[0]}${real ? '' : '      a token: node tools/local/cluster.mjs token anna'}
  Argo CD      http://127.0.0.1:${PORTS.argocd[0]}      user admin, the password: kubectl --context k3d-${NAME} -n argocd get secret argocd-initial-admin-secret -o go-template="{{.data.password|base64decode}}"
  OpenObserve  http://127.0.0.1:${PORTS.openobserve[0]}      user and password: secrets/local.json of gitops
  AWS          http://127.0.0.1:${PORTS.aws[0]}`);
}

async function status() {
  for (const a of await applications()) {
    const { sync, health, operationState, conditions } = a.status ?? {};
    console.log(`${a.metadata.name.padEnd(18)} ${(sync?.status ?? '?').padEnd(10)} ${health?.status ?? '?'}  ${a.spec.source.targetRevision.slice(0, 7)}`);
    for (const text of [operationState?.phase !== 'Succeeded' && operationState?.message, ...(conditions ?? []).map((c) => c.message)]) if (text) console.log(`    ${text.slice(0, 600)}`);
  }
  const pods = JSON.parse(await kubectl(['get', 'pods', '-A', '-o', 'json'])).items;
  for (const line of pods.map(unwell).filter(Boolean)) console.log(line);
  await addresses();
}

/** The way a client sees it: every service through the gateway, and then what OpenObserve knows about that. */
async function test() {
  const all = repositories(PARTS, root, isHere);
  const services = all.filter((r) => r.kind === 'business-service');
  const since = Date.now();
  await installLibraries();
  for (const { name, folder } of services) {
    say(`Testing ${name}`);
    await run('mvn', ['-B', '-ntp', '-q', '-P', 'outside', 'verify', '-pl', '!app', '-Dgroups=smoke|contract|system',
      `-DbaseUrl=http://127.0.0.1:${PORTS.gateway[0]}`, `-DawsPort=${PORTS.aws[0]}`, `-DsigningKey=${KEY}`], { cwd: folder });
  }
  const gitops = all.find((r) => r.kind === 'gitops');
  const { header } = JSON.parse(readFileSync(join(gitops.folder, 'secrets/local.json'), 'utf8'))['monitoring/openobserve-login'];
  const ask = async (path, body, method = body ? 'POST' : 'GET') => {
    const response = await fetch(`http://127.0.0.1:${PORTS.openobserve[0]}/api/${path}`, { method, headers: { authorization: header, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    return response.ok ? response.json().catch(() => ({})) : { hits: [], failed: await response.text() };
  };
  const within = async (what, minutes, look) => {
    for (const until = Date.now() + minutes * 60_000; ;) {
      const missing = await look();
      if (!missing) return say(what);
      if (Date.now() > until) throw new Error(`Not after ${minutes} minutes: ${what}. ${missing}`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  };
  const expected = [...services.map((s) => s.short), ...all.filter((r) => r.kind === 'api-gateway').map((r) => r.short)];
  const web = all.find((r) => r.kind === 'web');
  if (web) await client(web, async (mark) => {
    await within('An error in a browser arrived in the logs of the client', 2, async () => {
      const { hits } = await ask('default/_search?type=logs', { query: { sql: `SELECT service_name FROM "default" WHERE body LIKE '%${mark}%'`, start_time: since * 1000, end_time: Date.now() * 1000, size: 10 } });
      return hits.some((h) => h.service_name === web.short) ? '' : 'Nothing arrived';
    });
  });
  await within('Traces of the gateway and of every service arrived', 2, async () => {
    const { hits } = await ask('default/_search?type=traces', { query: { sql: 'SELECT DISTINCT service_name FROM "default"', start_time: since * 1000, end_time: Date.now() * 1000, size: 100 } });
    return expected.filter((s) => !hits.some((h) => h.service_name === s)).join(', ');
  });
  const job = `show-${since}`;
  await kubectl(['-n', 'monitoring', 'create', 'job', job, '--from=cronjob/show']);
  await kubectl(['-n', 'monitoring', 'wait', '--for=condition=Complete', `job/${job}`, '--timeout=180s']);
  say('OpenObserve has the dashboards and the alarms');
  const { list: alarms = [] } = await ask('v2/default/alerts?folder=default');
  const alarm = alarms.find((a) => a.name === 'calls-fail');
  const { failed } = alarm ? await ask(`v2/default/alerts/${alarm.alert_id}/trigger`, undefined, 'PATCH') : { failed: 'there is no alarm calls-fail' };
  if (failed) throw new Error(`The alarm does not ring: ${failed}`);
  await within('An alarm arrives where it should', 1, async () => {
    const seen = await kubectl(['-n', `${NAME}-local`, 'exec', 'deployment/stand-ins', '--', 'wget', '-qO-', 'http://localhost:8080/__admin/requests?limit=500']);
    return JSON.parse(seen).requests.some((r) => r.request.url === '/ticket' && r.request.loggedDate >= since) ? '' : 'Nothing arrived';
  });
  const old = oldCopies(neighbours());
  if (old.length) throw new Error(`Old copies of contracts: ${old.map((o) => `${o.contract} in ${o.name}`).join(', ')}. Bring them up to date with: node tools/local/repositories.mjs contracts`);
  say('Everything works together');
}

/** The client in a real browser, with the real services: sign in, add a car, change it, archive it. */
async function client({ name, folder }, errorArrived) {
  say(`Testing ${name}`);
  if (!existsSync(join(folder, 'node_modules'))) await run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: folder });
  await run('npm', ['run', '-s', 'browser'], { cwd: folder });
  const baseUrl = `http://127.0.0.1:${PORTS.gateway[0]}`;
  await run('npm', ['run', '-s', 'e2e', '--', '--grep', '@project'], { cwd: folder, env: { BASE_URL: baseUrl } });
  const mark = `test-${Date.now()}`;
  const record = { severityNumber: 17, severityText: 'ERROR', body: { stringValue: `A test of the devtools, no fault: ${mark}` } };
  // Like the client it sends no time. It says that it is another service; the collector must not believe it
  const resource = { attributes: [{ key: 'service.name', value: { stringValue: 'somebody-else' } }] };
  const { status: answer } = await fetch(`${baseUrl}/app/error-report`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ resourceLogs: [{ resource, scopeLogs: [{ logRecords: [record] }] }] }) });
  if (answer !== 200) throw new Error(`The report of an error was refused: ${answer}`);
  await errorArrived(mark);
}

/** Realistic data in every service that knows how to take it: its localdeployment/fill.mjs. */
async function fill(count = '200') {
  if (!/^[1-9]\d{0,5}$/.test(count)) throw new Error('How many? For example: fill 200');
  const generator = neighbours().find((r) => r.kind === 'test-data');
  if (!generator) throw new Error(`${NAME}-test-data-generator is missing`);
  const target = join(generator.folder, 'target');
  await installLibraries();
  await run('mvn', ['-B', '-ntp', '-q', 'package', '-DskipTests'], { cwd: generator.folder });
  const jar = list(target, /^[\w.-]+\d\.jar$/)[0];
  // The Java that Maven uses; the first one on the PATH may be an older one
  const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/java') : 'java';
  const cars = (await run(java, ['-jar', join(target, jar), 'cars', count])).split('\n').map((l) => JSON.parse(l));
  for (const s of repositories(PARTS, root, isHere).filter((r) => r.kind === 'business-service')) {
    const program = join(s.folder, 'localdeployment/fill.mjs');
    if (!existsSync(program)) continue;
    // Straight to the service: the gateway would slow down so many calls from one address
    const port = FIRST + 9;
    const way = spawn('kubectl', ['--context', `k3d-${NAME}`, '-n', `${NAME}-local`, 'port-forward', `service/${s.short}`, `${port}:80`], { stdio: ['ignore', 'pipe', 'inherit'] });
    try {
      await new Promise((done, fail) => { way.stdout.once('data', done); way.once('exit', () => fail(new Error(`${s.short} cannot be reached`))); });
      const { fill: into } = await import(pathToFileURL(program));
      say(`${s.short}: ${await into(cars, { baseUrl: `http://127.0.0.1:${port}`, token })}`);
    } finally { way.kill(); }
  }
}

async function down() {
  await run(await k3d(), ['cluster', 'delete', NAME]);
  rmSync(work, { recursive: true, force: true });
  const images = (await run('docker', ['images', '--format', '{{.Repository}}:{{.Tag}}'])).split('\n').filter((i) => i.startsWith(`${NAME}-local/`) || i.startsWith(`${NAME}-local-git:`));
  if (images.length) await run('docker', ['rmi', ...images], { allow: true });
  say('The cluster and its data are gone');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...args] = process.argv.slice(2);
  /** These sign tokens with the key of this computer, which the gateway does not know while Keycloak runs. */
  const withPlayed = (work) => () => {
    if (remembered() === 'keycloak') throw new Error(`"${command}" needs the played sign-in: node tools/local/cluster.mjs up --sign-in played`);
    return work();
  };
  const commands = { up: () => up(...args), test: withPlayed(test), status, down, fill: withPlayed(() => fill(...args)), token: withPlayed(() => console.log(token(...args))) };
  if (!commands[command]) {
    console.error(`Use one of: ${Object.keys(commands).join(', ')}`);
    process.exit(2);
  }
  try { await commands[command](); } catch (error) {
    console.error(without(error.message, hidden));
    process.exitCode = 1;
  }
}
