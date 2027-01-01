// The decisions of cluster.mjs, apart from everything that runs, so that they can be tested.
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';

/** Where a part stands on this computer: in its folder here, or in its repository next to this one. */
export const placeOf = (part, root) => resolve(part.folder ? join(root, part.folder) : part.repo === part.name || !part.repo ? join(root, '..', part.name) : root);

/** What runs in a cluster. The others are left alone. */
const DEPLOYED = ['business-service', 'api-gateway', 'feature-flags', 'web'];

export const runsHere = ({ kind }) => [...DEPLOYED, 'gitops', 'infrastructure'].includes(kind);

/** The parts of the project that are on this computer: { name, kind, short, folder }. */
export function repositories(all, root, isThere) {
  const project = all.find((r) => r.kind === 'devtools').name.replace(/-devtools$/, '');
  return all.filter(runsHere)
    .map((r) => ({ ...r, short: r.name.slice(project.length + 1), folder: placeOf(r, root) })).filter((r) => isThere(r, r.folder));
}

/** Whether the cluster runs it from a commit of its own. */
export const changed = ({ kind }) => DEPLOYED.includes(kind);

/** Services that a contract names but that do not run here, so a stand-in plays them. The sign-in and the receiver of alarms always are. */
export function standIns(used, all) {
  const own = new Set(all.filter((r) => DEPLOYED.includes(r.kind)).map((r) => r.short));
  return [...new Set(['alarms', 'login', ...used.map((u) => u.replace(/-v\d+$/, ''))])].filter((n) => !own.has(n)).sort();
}

/** What the images, the volumes and a build of everything need, with some room: a full disk stops every other program too. */
export const NEEDED_GB = 15;

/** The disks with too little space, in words. @param {{ place: string, free: number }[]} disks free in bytes */
export function tight(disks) {
  return disks.filter((d) => d.free < NEEDED_GB * 1024 ** 3).map((d) => `${d.place} has only ${(d.free / 1024 ** 3).toFixed(1)} GB free, and ${NEEDED_GB} are needed`);
}

/** One line for a program that does not run, with the reason of whoever knows it; null for a healthy one. */
export function unwell({ metadata, status }) {
  if (status.phase === 'Succeeded') return null;
  const waiting = (status.containerStatuses ?? []).find((c) => c.state?.waiting)?.state.waiting;
  if (status.phase === 'Running' && !waiting) return null;
  // Thrown out by the machine (full disk) or never placed on one: then no container knows why
  const reason = waiting ?? (status.reason ? status : (status.conditions ?? []).find((c) => c.status === 'False' && c.message)) ?? {};
  return `${metadata.namespace}/${metadata.name}: ${status.phase} ${reason.reason ?? ''} ${(reason.message ?? '').slice(0, 300)}`.trim();
}

/**
 * What still has to happen, in words; empty when everything runs in the version it should.
 * @param {object[]} applications as Argo CD describes them
 * @param {{ name, sha }[]} expected
 */
export function unready(applications, expected) {
  const by = new Map(applications.map((a) => [a.metadata.name, a]));
  const found = [];
  for (const { name, sha } of expected) {
    const app = by.get(name);
    if (!app) found.push(`${name} (not known yet)`);
    else if (app.spec.source.targetRevision !== sha) found.push(`${name} (still the version before)`);
  }
  for (const app of applications) {
    const { sync, health, operationState } = app.status ?? {};
    if (found.some((f) => f.startsWith(`${app.metadata.name} `))) continue;
    if (sync?.status !== 'Synced') found.push(`${app.metadata.name} (${operationState?.phase === 'Failed' ? 'failed, tries again' : 'being applied'})`);
    // A deploy that runs has not had its smoke test yet
    else if (operationState && operationState.phase !== 'Succeeded') found.push(`${app.metadata.name} (${operationState.phase.toLowerCase()})`);
    else if (health?.status !== 'Healthy') found.push(`${app.metadata.name} (starting)`);
  }
  return found;
}

/** Who signs people in: a page where a person chooses who to be, or the real Keycloak. */
const SIGN_INS = ['played', 'keycloak'];

/** What stands behind `up`, or what was chosen before; without both the played sign-in. */
export function chosenSignIn(args, before) {
  const [option, wanted, ...more] = args;
  if (args.length && (option !== '--sign-in' || !SIGN_INS.includes(wanted) || more.length)) throw new Error(`Usage: node tools/local/cluster.mjs up [--sign-in ${SIGN_INS.join('|')}]`);
  return wanted ?? (SIGN_INS.includes(before) ? before : 'played');
}

/** Where tokens come from, for everybody who has to know it. @param {string} address as the browser sees it */
export function signInOf(kind, address) {
  if (kind !== 'keycloak') return { kind, address, issuer: 'https://local-identity', keys: 'http://login/keys', client: { authority: address } };
  const realm = '/realms/volan';
  return { kind, address, issuer: `${address}${realm}`, keys: `http://sign-in${realm}/protocol/openid-connect/certs`, client: { authority: `${address}${realm}`, provider: 'google' } };
}

const put = (text, from, to, file) => {
  if (!text.includes(from)) throw new Error(`${file} has no ${from}, so this computer cannot put its own value there`);
  return text.replaceAll(from, to);
};
/** Other values for some lines of a settings file. A setting that is not there is not added. */
const lines = (text, values) => text.replace(/^([A-Z_]+)=.*$/gm, (line, name) => (Object.hasOwn(values, name) ? `${name}=${values[name]}` : line));
const json = (text, change) => `${JSON.stringify(change(JSON.parse(text)), null, 2)}\n`;

/**
 * Which file of the copy of a part gets which value: { path: (text) => text }. The repository itself never changes.
 * @param {{ kind: string }} part
 * @param {ReturnType<typeof signInOf>} signIn
 * @param {{ gateway: string, key?: string }} its address for the browser, and the public key that signs, which only the gateway needs
 */
export function signInFiles({ kind }, signIn, { gateway, key }) {
  const overlay = 'assembly-kubernetes/overlays/local';
  switch (kind) {
    case 'api-gateway': return {
      'environments.json': (text) => json(text, (all) => ({ ...all, local: { ...all.local, issuer: signIn.issuer } })),
      'keys/local.pem': () => key,
    };
    case 'web': return {
      [`${overlay}/config.json`]: (text) => json(text, (all) => ({ ...all, signIn: { ...all.signIn, ...signIn.client } })),
      [`${overlay}/environment.conf`]: (text) => put(text, 'http://127.0.0.1:8004', signIn.address, 'environment.conf'),
    };
    case 'business-service': return { [`${overlay}/settings.env`]: (text) => lines(text, { TOKEN_ISSUER: signIn.issuer, TOKEN_KEYS_URL: signIn.keys }) };
    case 'gitops': return { 'sign-in/overlays/local/addresses.env': (text) => lines(text, { KC_HOSTNAME: signIn.address, WEB_ORIGIN: gateway, WEB_ADDRESS: `${gateway}/app` }) };
    default: return {};
  }
}

/** The two values of Google. The messages never repeat the text: it holds a secret. */
export function googleOf(text) {
  let values;
  try { values = JSON.parse(text); } catch { throw new Error('.local/google.json is not JSON. It looks like {"clientId": "…", "clientSecret": "…"}'); }
  for (const name of ['clientId', 'clientSecret']) if (typeof values?.[name] !== 'string' || !values[name].trim()) throw new Error(`.local/google.json has no "${name}"`);
  return { id: values.clientId.trim(), secret: values.clientSecret.trim() };
}

/** What garage needs to send messages through Google, by the names in the file and those of its settings. */
const FIREBASE = { projectId: 'FIREBASE_PROJECT_ID', applicationId: 'FIREBASE_APPLICATION_ID', apiKey: 'FIREBASE_API_KEY', senderId: 'FIREBASE_SENDER_ID' };
/**
 * The values of .local/firebase.json. The messages never repeat the text: it holds a key.
 * @returns {{ settings: Record<string, string>, key: string, secret: string }} `key` is the file of Google as text, `secret` the
 * part of it that nobody may see
 */
export function firebaseOf(text) {
  let values;
  try { values = JSON.parse(text); } catch { throw new Error('.local/firebase.json is not JSON. Its form stands in docs/how-to/send-messages-from-the-local-cluster.md'); }
  const filled = (value) => typeof value === 'string' && /^[^\s]+$/.test(value.trim());
  for (const name of Object.keys(FIREBASE)) if (!filled(values?.[name])) throw new Error(`.local/firebase.json has no "${name}"`);
  const { key } = values;
  for (const name of ['project_id', 'client_email', 'token_uri', 'private_key']) if (typeof key?.[name] !== 'string' || !key[name].trim()) throw new Error(`.local/firebase.json has no "${name}" in "key"`);
  if (key.project_id !== values.projectId.trim()) throw new Error('.local/firebase.json: "key" belongs to another project than "projectId"');
  return { settings: Object.fromEntries(Object.entries(FIREBASE).map(([name, setting]) => [setting, values[name].trim()])), key: JSON.stringify(key), secret: key.private_key };
}

/**
 * The settings of a service with the public values of Google. The mark changes with the key, so that the pods start again
 * and read it; it does not tell the key.
 */
export function withFirebase(text, firebase) {
  if (!firebase || !/^FIREBASE_PROJECT_ID=/m.test(text)) return text;
  const mark = createHash('sha256').update(firebase.key).digest('hex').slice(0, 12);
  return `${lines(text, firebase.settings).trimEnd()}\nFIREBASE_KEY_MARK=${mark}\n`;
}

/** The name of the played provider where Google has its client id. */
const PLAYED = 'played';
/**
 * Who stands behind Keycloak, and the secrets it needs. The file decides about the provider; every other secret stays as the
 * cluster has it.
 * @param {Record<string, Record<string, string>>} known secrets of the cluster by name
 * @param {{ id: string, secret: string } | null} google from the file; without it the provider is played
 * @param {() => string} chance makes a new secret
 */
export function keycloakSecrets(known, google, chance) {
  const played = !google;
  const before = known['sign-in-google'];
  const secrets = {
    'sign-in-db': known['sign-in-db'] ?? { user: 'keycloak', password: chance() },
    'sign-in-invitations': known['sign-in-invitations'] ?? { 'client-secret': chance() },
    'sign-in-trips': known['sign-in-trips'] ?? { 'client-secret': chance() },
    'sign-in-google': google ? { 'client-id': google.id, 'client-secret': google.secret } : before?.['client-id'] === PLAYED ? before : { 'client-id': PLAYED, 'client-secret': chance() },
  };
  // Without the secrets of invitations and of Google Keycloak has never run here, so it makes its realm with exactly these
  // values. The one of the database says nothing about that: it comes from gitops, also with the played sign-in. The one of
  // trips says nothing either: a cluster from before that client does not have it
  return { secrets, played, first: !known['sign-in-invitations'] && !before };
}

/**
 * The app as this cluster has to know it: its client, and where its test build comes back to.
 * @param {(name: string) => string} read gives the text of a file of gitops
 * @param {{ appOf: Function, settingsOf: Function }} tools of gitops/tools/sign-in: values.mjs and try.mjs
 */
export function appIn(read, { appOf, settingsOf }) {
  const testReturn = settingsOf(read('sign-in/overlays/local/addresses.env')).ANDROID_TEST_RETURN;
  return { testReturn, app: appOf(JSON.parse(read('sign-in/base/realm-volan.json')), testReturn) };
}

/** The values of the clients as `giveValues` of gitops/tools/sign-in/values.mjs takes them, from `appIn` and `keycloakSecrets`. */
export function clientValues({ secrets, testReturn }) {
  const google = secrets['sign-in-google'];
  return {
    google: { id: google['client-id'], secret: google['client-secret'] },
    invite: secrets['sign-in-invitations']['client-secret'],
    readers: { trips: secrets['sign-in-trips']['client-secret'] },
    testReturn,
  };
}

/** Every secret of a client, so that none reaches the screen. */
export const clientSecrets = (secrets) => Object.values(secrets).map((s) => s['client-secret']).filter(Boolean);

/**
 * Stands for the values that Keycloak got, without saying them.
 * @param {{ secrets: object, played: boolean, app?: object }} wanted `app` comes from `appIn`: when the
 * realm file changes the client of the app, a realm that is there gets the change with the next "up"
 */
export function markOf({ secrets, played, app }) {
  const { 'sign-in-google': google, 'sign-in-invitations': invitations, 'sign-in-trips': trips } = secrets;
  return createHash('sha256').update(JSON.stringify([played, google['client-id'], google['client-secret'], invitations['client-secret'], trips['client-secret'], app])).digest('hex');
}

/** What the cluster remembers after success. */
export const rememberedOf = (wanted) => ({ mark: markOf(wanted), provider: kindOf(wanted.played) });

/** Whether a Keycloak that is there has to get the values. Without a mark nobody knows what it has: a run before broke off. */
export const handsOver = (wanted, mark) => !wanted.first && markOf(wanted) !== mark;

/** The Job that makes a temporary administrator, and the secret with its values. Both have this name. */
export const ADMINISTRATOR = 'sign-in-administrator';
/**
 * `kc.sh bootstrap-admin` beside the running Keycloak: the same image, settings and limits of security.
 * @param {object} deployment `sign-in`, as the cluster has it
 */
export function administratorJob({ metadata: { namespace }, spec: { template: { spec } } }) {
  const [server] = spec.containers;
  const needed = ['program', 'data', 'tmp']; // not the realm and its start
  const from = (key) => ({ secretKeyRef: { name: ADMINISTRATOR, key } });
  return {
    apiVersion: 'batch/v1', kind: 'Job', metadata: { namespace, name: ADMINISTRATOR },
    spec: {
      backoffLimit: 0, activeDeadlineSeconds: 300,
      ttlSecondsAfterFinished: 300, // for a run that is stopped in the middle; the secret belongs to the Job and goes with it
      template: {
        metadata: { labels: { app: ADMINISTRATOR } }, // not "sign-in": the service would send people here
        spec: {
          automountServiceAccountToken: false, restartPolicy: 'Never', securityContext: spec.securityContext, initContainers: spec.initContainers,
          containers: [{
            name: 'administrator', image: server.image,
            command: ['/opt/keycloak/bin/kc.sh', 'bootstrap-admin', 'service', '--no-prompt', '--client-id:env=ADMIN_CLIENT_ID', '--client-secret:env=ADMIN_CLIENT_SECRET'],
            envFrom: server.envFrom,
            env: [...server.env.filter(({ name }) => name.startsWith('KC_DB_')), { name: 'ADMIN_CLIENT_ID', valueFrom: from('id') }, { name: 'ADMIN_CLIENT_SECRET', valueFrom: from('secret') }],
            resources: { requests: { cpu: '100m', memory: '512Mi' }, limits: { memory: '512Mi' } },
            securityContext: server.securityContext,
            volumeMounts: server.volumeMounts.filter(({ name }) => needed.includes(name)),
          }],
          volumes: spec.volumes.filter(({ name }) => needed.includes(name)),
        },
      },
    },
  };
}

/** How a Job ended: 'Complete', 'Failed', or undefined while it runs. */
export const endOf = ({ status }) => (status?.conditions ?? []).find((c) => ['Complete', 'Failed'].includes(c.type) && c.status === 'True')?.type;

const kindOf = (played) => (played ? 'played' : 'google');
/** The provider that Keycloak has, for a cluster that does not remember it yet: its secret says so until it is changed. */
export const providerIn = (known) => (known['sign-in-google'] ? kindOf(known['sign-in-google']['client-id'] === PLAYED) : undefined);
/**
 * What the cluster remembers as the provider while the values are handed over. When another kind takes its place, the
 * sessions end in the middle of it. A run that breaks off after that leaves 'changing', so that the next one still says it.
 */
export const providerDuring = (last, played) => (last === kindOf(played) ? last : 'changing');

/**
 * What `up` says after the values were handed over.
 * @param {string[]} said by values.mjs, which knows only its own run
 * @param {string} last the provider that the cluster remembered before
 */
export function handedOver(said, played, last) {
  const who = played ? 'the page that plays Google' : 'Google with the values of .local/google.json';
  return last !== kindOf(played) || said.some((line) => line.includes('sign in again')) ? `The provider of the sign-in changed to ${who}, and everybody has to sign in again` : `The sign-in has the values of its provider: ${who}`;
}

/** Makes the database of Keycloak when it is not there. It can run again and again, also in a cluster that began without Keycloak. */
export function keycloakDatabase({ user, password }) {
  if (![user, password].every((v) => /^[\w-]+$/.test(v))) throw new Error('The secret sign-in-db has signs that do not fit into SQL');
  return `SELECT 'CREATE ROLE ${user} LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${user}') \\gexec
ALTER ROLE ${user} PASSWORD '${password}';
SELECT 'CREATE DATABASE keycloak OWNER ${user}' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'keycloak') \\gexec
`;
}

/** A text for the screen, without the values that nobody may see. */
export const without = (text, hidden) => hidden.filter(Boolean).reduce((t, value) => t.replaceAll(value, '***'), text);
