// The decisions of cluster.mjs, apart from everything that runs, so that they can be tested.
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

/** The name of the played provider where Google has its client id. */
const PLAYED = 'played';
/**
 * Who plays the provider behind Keycloak, and the secrets it needs. The realm takes them only when it is made, so those that
 * the cluster has stay, and other values in the file are only reported.
 * @param {Record<string, Record<string, string>>} known secrets of the cluster by name
 * @param {{ id: string, secret: string } | null} google from the file
 * @param {() => string} chance makes a new secret
 */
export function keycloakSecrets(known, google, chance) {
  const secrets = {
    'sign-in-db': known['sign-in-db'] ?? { user: 'keycloak', password: chance() },
    'sign-in-invitations': known['sign-in-invitations'] ?? { 'client-secret': chance() },
    'sign-in-google': known['sign-in-google'] ?? (google ? { 'client-id': google.id, 'client-secret': google.secret } : { 'client-id': PLAYED, 'client-secret': chance() }),
  };
  const used = secrets['sign-in-google'];
  const played = used['client-id'] === PLAYED;
  return { secrets, played, late: google ? used['client-id'] !== google.id || used['client-secret'] !== google.secret : !played };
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
