// Starts the real Keycloak with the realm of this repository and a database, signs made-up people in and checks the tokens.
// Usage: node tools/sign-in/try.mjs       Needs Docker. It removes what it started.
// Volan has no passwords, so people come from another provider. Here login.mjs of the client plays Google; Google itself is
// never asked. Everything else is as in a cluster: the realm, start.sh, the limits, and invite.mjs, which invites the people.
// At the end values.mjs changes the values of the realm several times, each time with a temporary administrator of its own,
// and makes the clients trips and android in a realm from before them.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync, randomBytes, verify } from 'node:crypto';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { signingKey } from '../../../api-gateway/tools/gateway/build.mjs';
import { giveValues } from './values.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const base = `${root}sign-in/base/`;
const LOGIN = fileURLToPath(new URL('../../../web/localdeployment/stand-ins/login.mjs', import.meta.url));
const NODE = /image: (node:\S+)/.exec(readFileSync(new URL('../../../tools/local/manifests/sign-in.yaml', import.meta.url), 'utf8'))[1];
const POSTGRES = 'postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325';

/** The image Kubernetes would start: name, version and digest from kustomization.yaml. */
export function imageOf(kustomization) {
  const field = (name) => new RegExp(`^\\s+${name}: (\\S+)$`, 'm').exec(kustomization)?.[1];
  const [name, tag, digest] = [field('newName'), field('newTag'), field('digest')];
  if (!name || !tag || !digest) throw new Error('kustomization.yaml does not name an image with version and digest');
  return `${name}:${tag}@${digest}`;
}

/** The lines of a settings file, as Kubernetes reads them. */
export const settingsOf = (text) => Object.fromEntries(text.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));

/** The realm with login.mjs in the place of Google: at `address` for the browser, at `inside` for Keycloak. Every other setting stays. */
export function played(realm, address, inside) {
  const provider = realm.identityProviders.find((p) => p.alias === 'google');
  if (provider?.providerId !== 'google') throw new Error('The realm has no Google');
  const where = { issuer: address, authorizationUrl: `${address}/authorize`, tokenUrl: `${inside}/token`, jwksUrl: `${inside}/keys`, useJwksUrl: 'true' };
  const instead = { ...provider, providerId: 'oidc', config: { ...provider.config, ...where, clientAuthMethod: 'client_secret_post' } };
  return { ...realm, identityProviders: realm.identityProviders.map((p) => (p === provider ? instead : p)) };
}

/** What somebody reads on a page: without what is different each time. */
export const wordsOf = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/** The parts of an error page of Keycloak that somebody reads, its language, and where its link leads. */
export function errorPageOf(html) {
  const part = (pattern) => pattern.exec(html)?.[1];
  const words = (pattern) => { const found = part(pattern); return found && wordsOf(found); };
  return {
    lang: part(/<html[^>]*\slang="([^"]*)"/), title: words(/<h1[^>]*id="kc-page-title"[^>]*>([\s\S]*?)<\/h1>/),
    text: words(/id="kc-error-message">\s*<p[^>]*>([\s\S]*?)<\/p>/), link: words(/<a id="backToApplication"[^>]*>([\s\S]*?)<\/a>/),
    to: part(/<a id="backToApplication" href="([^"]*)"/)?.replaceAll('&amp;', '&'),
  };
}

/** What a token says. Whether its signature is right is another question. */
export const claimsOf = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));

export function signedBy(token, key) {
  const [head, body, signature] = token.split('.');
  return JSON.parse(Buffer.from(head, 'base64url').toString('utf8')).alg === 'RS256'
    && verify('RSA-SHA256', Buffer.from(`${head}.${body}`), key, Buffer.from(signature, 'base64url'));
}

/** Does it end after this many seconds? Keycloak looks at the clock twice, for `iat` and for `exp`; a new second in between gives one more. */
export const endsAfter = (seconds, { iat, exp }) => exp - iat === seconds || exp - iat === seconds + 1;

/** What a token says about a person: without its random numbers, which could contain any short name by chance. */
export const withoutRandom = ({ jti, sid, ...said }) => said;

export const challengeOf = (verifier) => createHash('sha256').update(verifier).digest('base64url');

/** Remembers cookies as a browser does, as far as a sign-in at one address needs it. */
export function jar() {
  const cookies = new Map(); // by path and name: two realms use the same names
  return {
    take(headers) {
      for (const line of headers.getSetCookie()) {
        const [pair, ...rest] = line.split(';').map((p) => p.trim());
        const at = pair.indexOf('=');
        const path = rest.find((r) => /^path=/i.test(r))?.slice(5) ?? '/';
        const key = `${path} ${pair.slice(0, at)}`;
        if (rest.some((r) => /^max-age=0$/i.test(r))) cookies.delete(key);
        else cookies.set(key, { path, pair });
      }
    },
    header: (path) => [...cookies.values()].filter((c) => path.startsWith(c.path)).map((c) => c.pair).join('; '),
  };
}

const freePort = () => new Promise((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const secret = () => randomBytes(24).toString('base64url');

async function main() {
  const started = Date.now();
  const name = `sign-in-try-${process.pid}`;
  const docker = (...args) => {
    try { return execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch (error) {
      throw new Error(`docker ${args[0]}: ${error.stderr?.trim() || error.message.split('\n')[0]}`); // without the values in the command
    }
  };
  const image = imageOf(readFileSync(`${base}kustomization.yaml`, 'utf8'));
  const port = await freePort();
  const address = `http://127.0.0.1:${port}`;
  const loginPort = await freePort();
  const google = `http://127.0.0.1:${loginPort}`;
  const realm = `${address}/realms/volan`;
  const passwords = { database: secret(), admin: secret(), google: secret(), invite: secret(), trips: secret() };
  const folder = mkdtempSync(join(tmpdir(), 'sign-in-try-'));
  chmodSync(folder, 0o755); // the programs in the containers are somebody else
  const file = (named, text) => { const path = join(folder, named); writeFileSync(path, text); return path; };
  const settings = {
    ...settingsOf(readFileSync(`${base}settings.env`, 'utf8')),
    ...settingsOf(readFileSync(`${root}sign-in/overlays/local/addresses.env`, 'utf8')),
    KC_HOSTNAME: address, KC_DB_URL_HOST: `${name}-db`, KC_DB_USERNAME: 'keycloak', KC_DB_PASSWORD: passwords.database,
    // Only here: what runs in a cluster has no administrator.
    KC_BOOTSTRAP_ADMIN_USERNAME: 'try', KC_BOOTSTRAP_ADMIN_PASSWORD: passwords.admin,
  };
  const back = `${settings.WEB_ADDRESS}/signed-in`;

  let admin;
  /** With its own time limit. Not AbortSignal.timeout: its timer lets Node end in the middle. */
  async function call(url, options = {}) {
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(new Error(`${url}: no answer within 15 s`)), 15_000);
    try {
      const response = await fetch(url, { redirect: 'manual', ...options, signal: patience.signal });
      return { status: response.status, headers: response.headers, text: await response.text() };
    } finally { clearTimeout(timer); }
  }

  /** As in sign-in.yaml: no root, and nothing to write except three folders. Docker puts a copy of the folder of the image into the last one. */
  const LIMITS = ['--user', '1000:1000', '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
    '--tmpfs', '/tmp', '--tmpfs', '/opt/keycloak/data:mode=1777', '--volume', '/opt/keycloak/lib/quarkus'];
  const environment = (values) => Object.entries(values).filter(([, v]) => v !== undefined).flatMap(([k, v]) => ['--env', `${k}=${v}`]);

  /** The same limits as in sign-in.yaml, with 1 GB. */
  async function start({ realmFile = `${base}realm-volan.json`, box = name, at = address, also = [], ...changes } = {}) {
    const since = Date.now();
    docker('run', '--detach', '--name', box, '--network', name, '--publish', `127.0.0.1:${new URL(at).port}:8080`,
      ...LIMITS, '--memory', '1g', '--memory-swap', '1g', '--volume', `${realmFile}:/opt/keycloak/data/import/realm-volan.json:ro`,
      '--volume', `${base}start.sh:/start/start.sh:ro`, ...also,
      ...environment({ ...settings, KC_HOSTNAME: at, ...changes }), '--entrypoint', 'sh', image, '/start/start.sh');
    const until = Date.now() + 120_000;
    for (;;) {
      try { if ((await call(`${at}/realms/volan/protocol/openid-connect/certs`)).status === 200) return Math.round((Date.now() - since) / 1000); } catch { /* not yet */ }
      if (docker('inspect', '--format', '{{.State.Running}}', box) !== 'true' || Date.now() > until) throw new Error('Keycloak does not start');
      await pause(500);
    }
  }

  const log = () => { const out = spawnSync('docker', ['logs', name], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return out.stdout + out.stderr; };
  /** The command as somebody types it. */
  const invite = (...args) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('invite.mjs', import.meta.url)), ...args],
      { encoding: 'utf8', env: { ...process.env, SIGN_IN_ADDRESS: address, INVITE_CLIENT_SECRET: passwords.invite } });
    return { status, text: (stdout + stderr).trim() };
  };
  const invited = (...args) => { const { status, text } = invite(...args); assert.equal(status, 0, text); return text; };

  /** Temporary administrators, one for each run of values.mjs: made beside the running Keycloak, in a container with the same database. The first command prepares the program for the others. */
  const temporary = Array.from({ length: 6 }, (_, i) => ({ id: `temporary-${i + 1}`, secret: secret() }));
  function bootstrap() {
    const { KC_BOOTSTRAP_ADMIN_USERNAME, KC_BOOTSTRAP_ADMIN_PASSWORD, ...own } = settings;
    docker('run', '--detach', '--name', `${name}-admin`, '--network', name, ...LIMITS, '--memory', '512m', '--memory-swap', '512m',
      ...environment({ ...own, ...Object.fromEntries(temporary.map((t, i) => [`SECRET_${i + 1}`, t.secret])) }), '--entrypoint', 'sh', image,
      '-c', temporary.map((t, i) => `/opt/keycloak/bin/kc.sh bootstrap-admin service ${i ? '--optimized ' : ''}--no-prompt --client-id ${t.id} --client-secret:env=SECRET_${i + 1}`).join(' && '));
  }
  async function bootstrapped() {
    const until = Date.now() + 180_000;
    while (docker('inspect', '--format', '{{.State.Running}}', `${name}-admin`) === 'true') {
      if (Date.now() > until) throw new Error('bootstrap-admin does not end');
      await pause(250);
    }
    if (docker('inspect', '--format', '{{.State.ExitCode}}', `${name}-admin`) !== '0') throw new Error(`bootstrap-admin: ${docker('logs', '--tail', '10', `${name}-admin`)}`);
  }

  async function manage(path, { method = 'GET', body } = {}) {
    if (!admin) {
      const answer = await call(`${address}/realms/master/protocol/openid-connect/token`, {
        method: 'POST', body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: 'try', password: passwords.admin }),
      });
      assert.equal(answer.status, 200, `the administrator of this try: ${answer.text}`);
      admin = JSON.parse(answer.text).access_token;
      setTimeout(() => { admin = undefined; }, 30_000).unref(); // it ends after a minute
    }
    const { status, headers, text } = await call(`${address}/admin/realms${path}`, {
      method, headers: { authorization: `Bearer ${admin}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body),
    });
    assert.ok(status < 300, `${method} ${path}: ${status} ${text}`);
    return headers.get('location')?.split('/').at(-1) ?? (text ? JSON.parse(text) : null);
  }

  /** Everybody who can sign in, as Keycloak has them. */
  const people = (inRealm = 'volan') => manage(`/${inRealm}/users`);

  /** How the two clients for people ask; the app as AppAuth does it, in its test build. */
  const asWeb = { client_id: 'web', scope: 'openid profile', redirect_uri: back };
  const asApp = { client_id: 'android', scope: 'openid profile offline_access', redirect_uri: settings.ANDROID_TEST_RETURN };
  const RELEASE = 'com.volan.app:/signed-in';

  const question = (verifier, changes = {}) => {
    const all = {
      ...asWeb, response_type: 'code', state: 'state-1', nonce: 'nonce-1',
      ...(verifier ? { code_challenge: challengeOf(verifier), code_challenge_method: 'S256' } : {}), kc_idp_hint: 'google', ...changes,
    };
    return `${realm}/protocol/openid-connect/auth?${new URLSearchParams(Object.entries(all).filter(([, v]) => v !== null))}`;
  };

  /** The same address in another realm of this Keycloak. */
  const inThe = (named, url) => url.replace('/realms/volan/', `/realms/${named}/`);

  /** Where the client shows that the sign-in ended without an answer. */
  const ended = `${back}?error=sign_in_ended`;
  /** What the realm file says in a language; the title in English is Keycloak's own. */
  const textsIn = (lang) => ({ errorTitle: 'We are sorry...', ...JSON.parse(readFileSync(`${base}realm-volan.json`, 'utf8')).localizationTexts[lang] });

  /** Goes through the pages as a browser: ends at the address of the client, or at a page that leads nowhere. */
  async function browse(url, cookies = jar(), person = 'anna', atGoogle = (to) => `${to}&person=${person}`) {
    for (let step = 0; step < 15; step++) {
      const { pathname, origin } = new URL(url);
      assert.ok([address, google].includes(origin), `leads to ${origin}`);
      if (origin === google) url = atGoogle(url); // what somebody does on the page of the played Google
      if (new URL(url).origin !== origin) continue; // went back without an answer of Google
      const answer = await call(url, { headers: origin === address ? { cookie: cookies.header(pathname) } : {} });
      if (origin === address) cookies.take(answer.headers);
      const to = answer.headers.get('location');
      if (!to) return { page: answer, cookies };
      if (to.startsWith(settings.WEB_ORIGIN) || to.startsWith('com.volan.app')) return { back: new URL(to), cookies };
      url = new URL(to, url).href;
    }
    throw new Error('goes round in circles');
  }

  const token = (fields, inRealm = 'volan') => call(inThe(inRealm, `${realm}/protocol/openid-connect/token`), { method: 'POST', body: new URLSearchParams({ client_id: 'web', ...fields }) });
  const codeFor = async (verifier, cookies, person, inRealm = 'volan', as = asWeb) => {
    const { back: to, page } = await browse(inThe(inRealm, question(verifier, as)), cookies, person);
    assert.ok(to, `no way back to the client: ${page?.status} ${wordsOf(page?.text ?? '').slice(0, 300)}`);
    assert.equal(to.href.split('?')[0], as.redirect_uri);
    assert.equal(to.searchParams.get('state'), 'state-1');
    assert.ok(to.searchParams.get('code'), `no code: ${to.search}`);
    return to.searchParams.get('code');
  };
  async function signIn(cookies, person, inRealm, as = asWeb) {
    const verifier = secret() + secret();
    const { client_id, redirect_uri } = as;
    const answer = await token({ client_id, grant_type: 'authorization_code', code: await codeFor(verifier, cookies, person, inRealm, as), redirect_uri, code_verifier: verifier }, inRealm);
    assert.equal(answer.status, 200, answer.text);
    return JSON.parse(answer.text);
  }
  const signInApp = (cookies = jar(), person = 'anna', inRealm = 'volan') => signIn(cookies, person, inRealm, asApp);
  /** What the app sends to stay signed in. */
  const lasting = (value) => ({ client_id: 'android', grant_type: 'refresh_token', refresh_token: value });
  const renewApp = async (value, inRealm) => {
    const answer = await token(lasting(value), inRealm);
    assert.equal(answer.status, 200, answer.text);
    return JSON.parse(answer.text);
  };
  const refused = async (fields, error) => {
    const answer = await token(fields);
    assert.ok(answer.status === 400 || answer.status === 401, `${answer.status}`);
    assert.equal(JSON.parse(answer.text).error, error);
    assert.doesNotMatch(answer.text, /access_token/);
  };
  /** Somebody comes back from the provider and stands before a page: no code, no token. */
  const turnedAway = async (person, cookies) => {
    const { page, back: to } = await browse(question(secret() + secret()), cookies, person);
    assert.ok(page, `${person} gets in: ${to}`);
    return { status: page.status, words: wordsOf(page.text) };
  };
  const published = async (inRealm = 'volan') => JSON.parse((await call(inThe(inRealm, `${realm}/protocol/openid-connect/certs`))).text);
  /** What the service trips sends to get a token. */
  const asTrips = (value) => ({ grant_type: 'client_credentials', client_id: 'trips', client_secret: value });
  const tokenOfTrips = async (value, inRealm) => {
    const answer = await token(asTrips(value), inRealm);
    assert.equal(answer.status, 200, answer.text);
    return JSON.parse(answer.text).access_token;
  };
  /** The client trips with everything it may, without what is different in each realm: numbers, the secret and its age. */
  const tripsIn = async (inRealm) => {
    const [{ id, secret: hidden, attributes: { 'client.secret.creation.time': age, ...attributes }, protocolMappers, ...client }] = await manage(`/${inRealm}/clients?clientId=trips`);
    const account = await manage(`/${inRealm}/clients/${id}/service-account-user`);
    const { id: number, containerId, ...role } = await manage(`/${inRealm}/roles/events-reader`);
    const names = async (path) => (await manage(path)).map((r) => r.name).sort();
    return {
      client: { ...client, attributes }, mappers: protocolMappers.map(({ id: own, ...mapper }) => mapper).sort((a, b) => (a.name < b.name ? -1 : 1)), role,
      allowed: await names(`/${inRealm}/clients/${id}/scope-mappings/realm`), account: [account.username, account.enabled], has: await names(`/${inRealm}/users/${account.id}/role-mappings/realm`),
    };
  };
  /** The client android with what it may, without the numbers that are different in each realm. */
  const appIn = async (inRealm) => {
    const [{ id, protocolMappers, ...client }] = await manage(`/${inRealm}/clients?clientId=android`);
    const { redirectUris, optionalClientScopes } = client;
    return {
      client: { ...client, redirectUris: redirectUris.sort(), optionalClientScopes: optionalClientScopes.sort() }, mappers: protocolMappers.map(({ id: own, ...mapper }) => mapper).sort((a, b) => (a.name < b.name ? -1 : 1)),
      allowed: (await manage(`/${inRealm}/clients/${id}/scope-mappings/realm`)).map((r) => r.name),
    };
  };
  /** How long somebody stays signed in, and how often a refresh token works. */
  const lastingIn = ({ revokeRefreshToken, refreshTokenMaxReuse, offlineSessionIdleTimeout }) => ({ revokeRefreshToken, refreshTokenMaxReuse, offlineSessionIdleTimeout });
  /** Everything of the realm that a second start could change. The order of lists has no meaning. */
  const state = async () => {
    const sorted = (value) => (Array.isArray(value) ? value.map(sorted).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1))
      : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : value);
    return sorted({
      realm: await manage('/volan/partial-export?exportClients=true&exportGroupsAndRoles=true', { method: 'POST' }), users: await people(), keys: await published(),
    });
  };

  let failed = 0;
  let passed = 0;
  const check = async (what, work) => {
    try { await work(); passed += 1; console.log(`ok    ${what}`); } catch (error) { failed += 1; console.log(`FAIL  ${what}: ${error.message.split('\n').slice(0, 12).join(' ')}`); }
  };
  try {
    docker('network', 'create', name);
    docker('run', '--detach', '--name', `${name}-db`, '--network', name, '--env', 'POSTGRES_USER=keycloak', '--env', `POSTGRES_PASSWORD=${passwords.database}`,
      '--env', `POSTGRES_DB=${settings.KC_DB_URL_DATABASE}`, POSTGRES);
    // Over the network, because the first start of PostgreSQL answers only at its socket
    for (let i = 0; ; i++) {
      try { docker('exec', `${name}-db`, 'pg_isready', '--host', '127.0.0.1', '--username', 'keycloak'); break; } catch (error) {
        if (i === 60) throw error;
        await pause(500);
      }
    }
    docker('run', '--detach', '--name', `${name}-google`, '--network', name, '--publish', `127.0.0.1:${loginPort}:8004`,
      '--user', '1000:1000', '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
      '--volume', `${LOGIN}:/program/login.mjs:ro`, '--volume', `${file('key.pem', generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }))}:/key.pem:ro`,
      '--env', 'KEY=/key.pem', '--env', 'PORT=8004', '--env', `ADDRESS=${google}`, '--env', `ISSUER=${google}`, NODE, 'node', '/program/login.mjs');

    // The file as it is and without a value, in a Keycloak and a database of its own, beside the other one.
    const without = async () => {
      const own = { box: `${name}-without`, at: `http://127.0.0.1:${await freePort()}` };
      const there = (path) => path.replace(address, own.at);
      docker('exec', `${name}-db`, 'createdb', '--username', 'keycloak', 'without');
      const clientsIn = async (clientId) => {
        const administrator = await call(`${own.at}/realms/master/protocol/openid-connect/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: 'try', password: passwords.admin }) });
        return JSON.parse((await call(`${own.at}/admin/realms/volan/clients?clientId=${clientId}`, { headers: { authorization: `Bearer ${JSON.parse(administrator.text).access_token}` } })).text);
      };
      await start({ ...own, KC_DB_URL_DATABASE: 'without', ANDROID_TEST_RETURN: undefined }); // as in every environment but local
      await check('without the two values Keycloak runs, offers no Google, and nobody can invite', async () => {
        for (const kc_idp_hint of [null, 'google']) {
          const answer = await call(there(question(secret() + secret(), { kc_idp_hint })));
          assert.equal(answer.headers.get('location'), null);
          assert.match(wordsOf(answer.text), /Volan/);
          assert.doesNotMatch(answer.text, /google/i);
        }
        const answer = await call(there(`${realm}/protocol/openid-connect/token`), { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: 'invitations', client_secret: '${INVITE_CLIENT_SECRET}' }) });
        assert.equal(answer.status, 401);
      });
      await check('without its secret trips is switched off, and neither an empty secret nor the name of the variable gets a token', async () => {
        for (const value of ['', '${TRIPS_CLIENT_SECRET}']) {
          const answer = await call(there(`${realm}/protocol/openid-connect/token`), { method: 'POST', body: new URLSearchParams(asTrips(value)) });
          assert.equal(answer.status, 401, `"${value}"`);
          assert.doesNotMatch(answer.text, /access_token/);
        }
        assert.deepEqual((await clientsIn('trips')).map((c) => c.enabled), [false]);
      });
      await check('in an environment that does not name the test build of the app, only the release may come back', async () => {
        assert.deepEqual((await clientsIn('android')).map((c) => c.redirectUris), [[RELEASE]]);
        const words = async (redirect_uri) => wordsOf((await call(there(question(secret() + secret(), { ...asApp, redirect_uri })))).text);
        assert.match(await words(asApp.redirect_uri), /redirect_uri/);
        assert.doesNotMatch(await words(RELEASE), /redirect_uri/); // it goes on to the provider, which is not there
      });
      docker('rm', '--force', '--volumes', own.box);
    };
    // The other one has three realms: `volan` with the played provider, `offered`, which is the file with the real Google, and
    // `before`, which is `volan` as it was before the client trips and its role, and before the app.
    const asItIs = JSON.parse(readFileSync(`${base}realm-volan.json`, 'utf8'));
    const withPlayed = played(asItIs, google, `http://${name}-google:8004`);
    const { revokeRefreshToken, refreshTokenMaxReuse, offlineSessionIdleTimeout, ...older } = withPlayed;
    const isNew = (client) => ['trips', 'android'].includes(client);
    const fromBefore = {
      ...older, realm: 'before', roles: { realm: withPlayed.roles.realm.filter((r) => r.name !== 'events-reader') }, clients: withPlayed.clients.filter((c) => !isNew(c.clientId)),
      scopeMappings: withPlayed.scopeMappings.filter((m) => !isNew(m.client)), users: withPlayed.users.filter((u) => u.serviceAccountClientId !== 'trips'),
    };
    assert.doesNotMatch(JSON.stringify(fromBefore), /trips|events-reader|android/i);
    const values = {
      realmFile: file('realm-volan.json', JSON.stringify(withPlayed)),
      also: ['--volume', `${file('realm-offered.json', JSON.stringify({ ...asItIs, realm: 'offered' }))}:/opt/keycloak/data/import/realm-offered.json:ro`,
        '--volume', `${file('realm-before.json', JSON.stringify(fromBefore))}:/opt/keycloak/data/import/realm-before.json:ro`],
      GOOGLE_CLIENT_ID: 'made-up', GOOGLE_CLIENT_SECRET: passwords.google, INVITE_CLIENT_SECRET: passwords.invite, TRIPS_CLIENT_SECRET: passwords.trips,
    };
    const others = Promise.allSettled([without()]);
    const first = await start(values);
    bootstrap(); // takes a while, so it runs beside the checks
    await check('with the two values the way leads to Google, with and without the hint of the client', async () => {
      const there = (path) => path.replace('/realms/volan', '/realms/offered');
      for (const kc_idp_hint of [null, 'google']) { // Google is not asked: only where the way leads is looked at
        const cookies = jar();
        const answer = await call(there(question(secret() + secret(), { kc_idp_hint })));
        cookies.take(answer.headers);
        const next = new URL(answer.headers.get('location'));
        const to = new URL((await call(next.href, { headers: { cookie: cookies.header(next.pathname) } })).headers.get('location'));
        assert.equal(to.origin, 'https://accounts.google.com');
        assert.equal(to.searchParams.get('client_id'), 'made-up');
        assert.equal(to.searchParams.get('redirect_uri'), there(`${realm}/broker/google/endpoint`));
        assert.ok(!to.href.includes(passwords.google));
      }
    });
    const unknown = await turnedAway('eva'); // before she is invited
    const files = () => execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: root, encoding: 'utf8' });
    const untouched = files();
    const said = [];
    await check('an invitation makes one person, however often and in whatever spelling', async () => {
      assert.equal(invited('list'), 'Nobody is invited.');
      for (const spelling of ['Anna@Example.com', 'anna@example.com', 'ANNA@example.com']) said.push(invited('add', spelling));
      said.push(invited('add', 'eva@example.com'));
      assert.deepEqual(said, ['Invited.', 'Was invited already.', 'Was invited already.', 'Invited.']);
      assert.deepEqual((await people()).map((p) => p.email).sort(), ['anna@example.com', 'eva@example.com']);
      assert.equal(invited('list'), 'anna@example.com\neva@example.com');
    });
    await check('inviting puts no address into the output, the log of Keycloak or a file', () => {
      assert.doesNotMatch(said.join('\n'), /@|anna|eva/i);
      assert.doesNotMatch(log(), /anna|eva@|example\.com/i);
      assert.equal(files(), untouched);
    });
    const anna = (await people()).find((p) => p.email === 'anna@example.com')?.id;
    const cookies = jar();
    let tokens;

    await check('an invited person signs in through the provider: code with PKCE gives a token', async () => { tokens = await signIn(cookies); assert.equal(tokens.token_type, 'Bearer'); });
    if (!tokens) throw new Error('without a token there is nothing more to check');
    const access = claimsOf(tokens.access_token);
    const id = claimsOf(tokens.id_token);

    await check('without PKCE there is no code, also not with the weak kind (plain)', async () => {
      for (const changes of [{}, { code_challenge: 'x'.repeat(43), code_challenge_method: 'plain' }]) {
        // With the cookies of somebody who is signed in, so that nothing else can be the reason
        const { back: to } = await browse(question(null, changes), cookies);
        assert.equal(to?.searchParams.get('code'), null);
        assert.equal(to.searchParams.get('error'), 'invalid_request');
      }
    });
    await check('a code without its verifier, or with a wrong one, gives no token', async () => {
      const fields = async () => ({ grant_type: 'authorization_code', code: await codeFor(secret() + secret(), cookies), redirect_uri: back });
      await refused(await fields(), 'invalid_grant');
      await refused({ ...await fields(), code_verifier: secret() + secret() }, 'invalid_grant');
    });
    await check('a foreign return address is refused, and nobody is sent there', async () => {
      for (const to of ['https://foreign.example/signed-in', `${back}/more`, `${settings.WEB_ORIGIN}/other`, `${back}?next=https://foreign.example`]) {
        const { page } = await browse(question(secret() + secret(), { redirect_uri: to }), cookies);
        assert.equal(page?.status, 400, to);
      }
    });
    await check('the access token is for volan, with the number of the person and the role', () => {
      assert.equal(access.iss, realm);
      assert.equal(access.sub, anna);
      assert.ok([access.aud].flat().includes('volan'), `aud: ${access.aud}`);
      assert.deepEqual(access.realm_access?.roles, ['member']);
    });
    await check('the access token ends after 10 minutes', () => {
      // Not `expires_in` of the answer: it is what is left when Keycloak answers, so sometimes 599.
      assert.ok(endsAfter(600, access), `${access.exp - access.iat} s`);
    });
    await check('the access token has neither name nor mail address', () => {
      for (const claim of ['name', 'email', 'preferred_username', 'given_name', 'family_name']) assert.ok(!Object.hasOwn(access, claim), claim);
      assert.doesNotMatch(JSON.stringify(withoutRandom(access)), /anna|schmidt|example\.com/i);
    });
    await check('the name for the header is in the ID token', () => { assert.equal(id.name, 'Anna Schmidt'); assert.equal(id.sub, anna); assert.equal(id.aud, 'web'); assert.ok(!Object.hasOwn(id, 'email')); });
    await check('exactly one published key is for RS256, the gateway accepts it, and it signed the tokens', async () => {
      const keys = await published();
      assert.equal(keys.keys.filter((k) => k.alg === 'RS256').length, 1);
      const key = signingKey(keys);
      assert.ok(signedBy(tokens.access_token, key) && signedBy(tokens.id_token, key));
    });
    await check('the person keeps the same number at the next sign-in, in another browser', async () => assert.equal(claimsOf((await signIn(jar())).access_token).sub, access.sub));
    await check('a renewed token says the same', async () => {
      const answer = await token({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token });
      assert.equal(answer.status, 200, answer.text);
      const { sub, aud, realm_access: roles, exp, iat, ...rest } = claimsOf(JSON.parse(answer.text).access_token);
      assert.deepEqual([sub, aud, roles], [access.sub, access.aud, access.realm_access]);
      assert.ok(endsAfter(600, { iat, exp }), `${exp - iat} s`);
      assert.ok(!['name', 'email', 'preferred_username'].some((c) => Object.hasOwn(rest, c)));
    });
    await check('nobody can use a password or register', async () => {
      await refused({ grant_type: 'password', username: 'anna', password: secret() }, 'unauthorized_client');
      const { back: to } = await browse(question(secret() + secret(), { kc_idp_hint: null }));
      assert.ok(to?.searchParams.get('code'), 'a page of its own stands in the way');
      const { page } = await browse(question(secret() + secret(), { kc_idp_hint: 'unknown', prompt: 'login' }));
      assert.doesNotMatch(page?.text ?? '', /type="password"|registrations/);
      const form = await browse(question(secret() + secret(), { kc_idp_hint: null }).replace('/auth?', '/registrations?'));
      assert.doesNotMatch(form.page?.text ?? '', /type="password"|name="email"/);
    });
    await check('only pages of the client may read an answer', async () => {
      const allowed = async (origin) => (await call(`${realm}/protocol/openid-connect/token`, {
        method: 'POST', headers: { origin }, body: new URLSearchParams({ client_id: 'web', grant_type: 'authorization_code', code: 'x', redirect_uri: back, code_verifier: 'x'.repeat(43) }),
      })).headers.get('access-control-allow-origin');
      assert.equal(await allowed(settings.WEB_ORIGIN), settings.WEB_ORIGIN);
      assert.equal(await allowed('https://foreign.example'), null);
    });

    await check('the app: code with PKCE gives an access token and a refresh token that ends after 60 days without use', async () => {
      const got = await signInApp(cookies); // in the browser where somebody is signed in already, as on a phone
      assert.equal(got.token_type, 'Bearer');
      const { typ, iat, exp } = claimsOf(got.refresh_token);
      assert.equal(typ, 'Offline');
      assert.ok(endsAfter(60 * 24 * 60 * 60, { iat, exp }), `${exp - iat} s`);
      const release = { ...asApp, redirect_uri: RELEASE };
      assert.ok((await signIn(jar(), 'anna', 'volan', release)).refresh_token, 'the release');
    });
    await check('the app gets no code without PKCE or with the weak kind, and no token without the right verifier', async () => {
      for (const changes of [{}, { code_challenge: 'x'.repeat(43), code_challenge_method: 'plain' }]) {
        const { back: to } = await browse(question(null, { ...asApp, ...changes }), cookies);
        assert.equal(to.searchParams.get('code'), null);
        assert.equal(to.searchParams.get('error'), 'invalid_request');
      }
      const fields = async () => ({ client_id: 'android', grant_type: 'authorization_code', code: await codeFor(secret() + secret(), cookies, 'anna', 'volan', asApp), redirect_uri: asApp.redirect_uri });
      await refused(await fields(), 'invalid_grant');
      await refused({ ...await fields(), code_verifier: secret() + secret() }, 'invalid_grant');
    });
    await check('any other return address of the app is refused, also the one of web', async () => {
      for (const to of ['com.volan.app.shrunk:/signed-in', 'com.volan.app:/other', 'com.volan.app:/signed-in/more', 'com.volan.app://signed-in', 'com.foreign.app:/signed-in', 'https://foreign.example/signed-in', back]) {
        const { page } = await browse(question(secret() + secret(), { ...asApp, redirect_uri: to }), cookies);
        assert.equal(page?.status, 400, to);
      }
    });
    await check('the access token of the app says the same as the one of web about the person, also a renewed one, and has neither name nor address', async () => {
      const got = await signInApp();
      for (const text of [got.access_token, (await renewApp(got.refresh_token)).access_token]) {
        const claims = claimsOf(text);
        assert.deepEqual([claims.sub, claims.aud, claims.realm_access, claims.iss, claims.resource_access], [access.sub, access.aud, access.realm_access, access.iss, undefined]);
        assert.equal(claims.azp, 'android');
        assert.ok(endsAfter(600, claims), `${claims.exp - claims.iat} s`);
        for (const claim of ['name', 'email', 'preferred_username', 'given_name', 'family_name']) assert.ok(!Object.hasOwn(claims, claim), claim);
        assert.doesNotMatch(JSON.stringify(withoutRandom(claims)), /anna|schmidt|example\.com/i);
      }
      assert.equal(claimsOf(got.id_token).name, 'Anna Schmidt');
    });
    await check('a refresh token of the app works once: a second time it is refused, and the session has ended, also for the newest token', async () => {
      const got = await signInApp();
      const next = await renewApp(got.refresh_token);
      assert.notEqual(next.refresh_token, got.refresh_token);
      const newest = await renewApp(next.refresh_token);
      await refused(lasting(got.refresh_token), 'invalid_grant');
      await refused(lasting(newest.refresh_token), 'invalid_grant');
    });
    await check('after giving its refresh token back the app cannot refresh any more, the page for signing out still leads back to it, and a second phone stays signed in', async () => {
      const phone = jar();
      const [mine, second] = [await signInApp(phone), await signInApp()];
      const revoke = (client_id, value) => call(`${realm}/protocol/openid-connect/revoke`, { method: 'POST', body: new URLSearchParams({ client_id, token: value }) });
      const { revocation_endpoint: named } = JSON.parse((await call(`${realm}/.well-known/openid-configuration`)).text);
      assert.equal(named, `${realm}/protocol/openid-connect/revoke`);
      assert.equal((await revoke('web', mine.refresh_token)).status, 400);
      const newest = await renewApp(mine.refresh_token); // another client ended nothing
      assert.equal((await revoke('android', newest.refresh_token)).status, 200);
      await refused(lasting(newest.refresh_token), 'invalid_grant');
      const page = `${realm}/protocol/openid-connect/logout?${new URLSearchParams({ id_token_hint: newest.id_token, post_logout_redirect_uri: asApp.redirect_uri, state: 'state-2' })}`;
      assert.equal((await browse(page, phone)).back?.href, `${asApp.redirect_uri}?state=state-2`);
      await renewApp(second.refresh_token);
    });
    await check('web cannot get offline_access, and its refresh token is one that ends with the session', async () => {
      const { back: to } = await browse(question(secret() + secret(), { scope: 'openid profile offline_access' }), cookies);
      assert.deepEqual([to?.searchParams.get('code'), to?.searchParams.get('error')], [null, 'invalid_scope']);
      assert.equal(claimsOf(tokens.refresh_token).typ, 'Refresh');
    });

    let refusal;
    await check('somebody who is not invited gets no token and no account', async () => {
      refusal = await turnedAway('ben');
      assert.match(refusal.words, /only for people who were invited/);
      assert.doesNotMatch(refusal.words, /ben|example\.com|google|exist/i);
      assert.equal((await people()).length, 2);
    });
    await check('an invited address that the provider calls not confirmed gets no token, and reads the same', async () => {
      const eva = await turnedAway('eva');
      assert.equal(eva.words, refusal.words);
      assert.deepEqual(eva, unknown, 'is not the same as before she was invited');
      assert.equal(await manage(`/volan/users/${(await people()).find((p) => p.email === 'eva@example.com').id}/federated-identity`).then((l) => l.length), 0);
    });
    await check('after `remove` no sign-in and no refresh, and the page is the same', async () => {
      const own = jar();
      invited('add', 'ben@example.com');
      const ben = await signIn(own, 'ben');
      assert.deepEqual(claimsOf(ben.access_token).realm_access?.roles, ['member']);
      const renewed = await token({ grant_type: 'refresh_token', refresh_token: ben.refresh_token });
      assert.equal(renewed.status, 200, 'the session has to live before');
      assert.doesNotMatch(invited('remove', 'Ben@Example.com'), /@|ben\b/i);
      await refused({ grant_type: 'refresh_token', refresh_token: JSON.parse(renewed.text).refresh_token }, 'invalid_grant');
      assert.equal((await turnedAway('ben', own)).words, refusal.words, 'in the same browser');
      assert.equal((await turnedAway('ben')).words, refusal.words, 'in another browser');
      assert.equal(invited('list'), 'anna@example.com\neva@example.com');
      assert.equal(invited('add', 'ben@example.com'), 'Invited again.');
      assert.equal(claimsOf((await signIn(jar(), 'ben')).access_token).sub, claimsOf(ben.access_token).sub, 'and is the same person as before');
      invited('remove', 'ben@example.com');
    });
    await check('after `remove` the app gets no new token, also not when the person is invited again', async () => {
      invited('add', 'ben@example.com');
      const { refresh_token: lives } = await renewApp((await signInApp(jar(), 'ben')).refresh_token); // the session has to live before
      invited('remove', 'ben@example.com');
      await refused(lasting(lives), 'invalid_grant');
      invited('add', 'ben@example.com');
      await refused(lasting(lives), 'invalid_grant');
      invited('remove', 'ben@example.com');
    });
    await check('somebody who is not invited reads the page in their language with the app too, without a link, and gets no token', async () => {
      for (const lang of ['bg', 'en']) {
        const texts = textsIn(lang);
        const { page, back: to } = await browse(question(secret() + secret(), { ...asApp, ui_locales: lang }), jar(), 'sam');
        assert.equal(to, undefined);
        assert.equal(page.status, 401);
        assert.deepEqual(errorPageOf(page.text), { lang, title: texts.errorTitle, text: texts.federatedIdentityUnavailableMessage, link: undefined, to: undefined });
        assert.doesNotMatch(page.text, /access_token|[?&]code=/);
      }
    });
    await check('an invitation that was taken back before the first sign-in lets nobody in', async () => {
      invited('add', 'sam@example.com');
      invited('remove', 'sam@example.com');
      assert.equal((await turnedAway('sam')).words, refusal.words);
      assert.ok(!(await people()).some((p) => p.email === 'sam@example.com'), 'nothing is kept of somebody who never came');
      assert.equal(invite('remove', 'nobody@example.com').status, 1);
    });
    await check('every refusal says the same in the language that was asked for, and has a link back to the client', async () => {
      const own = jar();
      invited('add', 'ben@example.com');
      await signIn(own, 'ben');
      invited('remove', 'ben@example.com');
      for (const lang of ['bg', 'en']) { // one after the other in the same browser: the second is not the one from before
        const texts = textsIn(lang);
        const expected = { lang, title: texts.errorTitle, text: texts.accountDisabledMessage, link: texts.backToApplication, to: ended };
        const pages = [];
        for (const [person, status] of [['sam', 401], ['ben', 400], ['eva', 502]]) { // not invited, blocked, address not confirmed
          const { page } = await browse(question(secret() + secret(), { ui_locales: lang }), person === 'ben' ? own : jar(), person);
          assert.equal(page?.status, status, person);
          assert.deepEqual(errorPageOf(page.text), expected, `${person}, ${lang}`);
          pages.push(wordsOf(page.text));
        }
        assert.equal(new Set(pages).size, 1, `${lang}: ${pages.join(' | ')}`);
      }
    });
    await check('the wish to choose an account reaches the provider, and whoever cancels there finds the same link and no talk of invitations', async () => {
      const own = jar();
      for (const lang of ['bg', 'en']) {
        const asked = [];
        const cancel = (url) => {
          const { searchParams } = new URL(url);
          asked.push(searchParams.get('prompt'));
          assert.equal(searchParams.get('redirect_uri'), `${realm}/broker/google/endpoint`);
          return `${searchParams.get('redirect_uri')}?${new URLSearchParams({ error: 'access_denied', state: searchParams.get('state') })}`;
        };
        const { page } = await browse(question(secret() + secret(), { ui_locales: lang, prompt: 'select_account' }), own, undefined, cancel);
        assert.deepEqual(asked, ['select_account']);
        assert.equal(page?.status, 400);
        const texts = textsIn(lang);
        assert.deepEqual(errorPageOf(page.text), {
          lang, title: texts.errorTitle, text: texts['access-denied-when-idp-auth'].replace('{0}', 'Google'), link: texts.backToApplication, to: ended,
        });
        assert.doesNotMatch(wordsOf(page.text), /invite|покан/i);
      }
    });
    await check('no address of anybody is in the log of Keycloak', () => assert.doesNotMatch(log(), /@example\.com/i));
    await check('the command for invitations can do nothing but look after people', async () => {
      const got = JSON.parse((await token({ grant_type: 'client_credentials', client_id: 'invitations', client_secret: passwords.invite })).text).access_token;
      const may = async (path) => (await call(`${address}/admin/realms${path}`, { headers: { authorization: `Bearer ${got}` } })).status;
      assert.equal(await may('/volan/users'), 200);
      for (const path of ['/volan/clients', '/volan/identity-provider/instances', '/volan/events', '/master/users']) assert.equal(await may(path), 403, path);
      assert.ok(![claimsOf(got).aud].flat().includes('volan'));
      await refused({ grant_type: 'client_credentials', client_id: 'invitations', client_secret: secret() }, 'unauthorized_client');
    });
    await check('trips gets a token with its secret: for volan, with a number, only the role events-reader, and for 10 minutes', async () => {
      const got = await tokenOfTrips(passwords.trips);
      const claims = claimsOf(got);
      assert.deepEqual(claims.realm_access?.roles, ['events-reader']);
      assert.ok([claims.aud].flat().includes('volan'), `aud: ${claims.aud}`);
      assert.ok(claims.sub);
      assert.equal(claims.iss, realm);
      assert.ok(endsAfter(600, claims), `${claims.exp - claims.iat} s`);
      assert.ok(signedBy(got, signingKey(await published())));
    });
    await check('trips gets no token with a wrong secret, a password or a code', async () => {
      for (const value of [secret(), '', '${TRIPS_CLIENT_SECRET}']) {
        const answer = await token(asTrips(value));
        assert.equal(answer.status, 401, answer.text);
        assert.doesNotMatch(answer.text, /access_token/);
      }
      const own = { client_id: 'trips', client_secret: passwords.trips };
      await refused({ ...own, grant_type: 'password', username: 'anna@example.com', password: secret() }, 'unauthorized_client');
      const verifier = secret() + secret();
      await refused({ ...own, grant_type: 'authorization_code', code: await codeFor(verifier, cookies), redirect_uri: back, code_verifier: verifier }, 'invalid_grant'); // a code belongs to the client that asked for it, and trips gets none:
      const { page } = await browse(question(secret() + secret(), { client_id: 'trips' }), cookies); // signed in, so nothing else can be the reason
      assert.ok(page?.status >= 400, `the way to a code: ${page?.status}`);
    });
    await check('trips is not let into the interface for administrators', async () => {
      // 401 and not 403: without the scope kc-admin-api Keycloak does not take the token there at all, so it asks for no role
      const authorization = `Bearer ${await tokenOfTrips(passwords.trips)}`;
      for (const path of ['/volan/users', '/volan/clients']) assert.equal((await call(`${address}/admin/realms${path}`, { headers: { authorization } })).status, 401, path);
    });
    await check('nobody who was invited has the role events-reader, and the token of web does not have it even when somebody gives it by hand', async () => {
      const path = `/volan/users/${anna}/role-mappings/realm`;
      const names = async () => (await manage(path)).map((r) => r.name);
      assert.ok((await names()).includes('member') && !(await names()).includes('events-reader'), (await names()).join());
      const role = [await manage('/volan/roles/events-reader')];
      await manage(path, { method: 'POST', body: role });
      try {
        assert.ok((await names()).includes('events-reader'));
        assert.deepEqual(claimsOf((await signIn(jar())).access_token).realm_access?.roles, ['member']);
      } finally { await manage(path, { method: 'DELETE', body: role }); }
    });
    await check('the list of invited people shows no service account', async () => {
      assert.deepEqual((await tripsIn('volan')).account, ['service-account-trips', true]); // it is there
      assert.equal(invited('list'), 'anna@example.com\neva@example.com');
    });

    const onThePhone = await signInApp();
    const before = await state();
    const used = docker('stats', '--no-stream', '--format', '{{.MemUsage}}', name);
    docker('stop', '--time', '20', name);
    docker('rm', '--volumes', name);
    admin = undefined;
    const second = await start(values);
    await check('starting twice with the same database changes nothing', async () => assert.deepEqual(await state(), before));
    await check('and loses no person: the same one signs in, with the same number and the same key', async () => {
      const again = await signIn(jar());
      assert.equal(claimsOf(again.access_token).sub, access.sub);
      assert.ok(signedBy(again.access_token, signingKey(before.keys)));
    });
    await check('and the app stays signed in', async () => assert.equal(claimsOf((await renewApp(onThePhone.refresh_token)).access_token).sub, access.sub));
    await check('signing out leads back to the client, and to no foreign address', async () => {
      const out = (to) => call(`${realm}/protocol/openid-connect/logout?${new URLSearchParams({ id_token_hint: tokens.id_token, post_logout_redirect_uri: to })}`);
      assert.equal((await out('https://foreign.example/')).status, 400);
      const answer = await out(`${settings.WEB_ADDRESS}/`);
      assert.equal(answer.headers.get('location'), `${settings.WEB_ADDRESS}/`, `${answer.status}`);
    });

    // Other values for the realm that is there, with values.mjs: first the played provider, then the real Google, twice, and back.
    await bootstrapped();
    const toBeUsed = [...temporary];
    const googleSecret = secret();
    const newInvite = secret();
    const newTrips = secret();
    const spoken = [];
    /** One run with a temporary administrator of its own, who has to be gone after it. */
    const changeValues = async (work) => {
      const own = toBeUsed.shift();
      const asOwn = () => call(`${address}/realms/master/protocol/openid-connect/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: own.id, client_secret: own.secret }) });
      const old = JSON.parse((await asOwn()).text).access_token;
      const may = async () => (await call(`${address}/admin/realms/master/clients`, { headers: { authorization: `Bearer ${old}` } })).status;
      assert.equal(await may(), 200, 'the temporary administrator has to work before');
      spoken.push(await work(own));
      assert.equal(await may(), 401, 'its old token');
      assert.equal((await asOwn()).status, 401, 'a new token');
      assert.ok(!(await manage('/master/clients')).some((c) => c.clientId === own.id), 'it is still in master');
    };
    const asCommand = (own) => {
      const { status, stdout, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('values.mjs', import.meta.url))], {
        encoding: 'utf8', env: { ...process.env, SIGN_IN_ADDRESS: address, ADMIN_CLIENT_ID: own.id, ADMIN_CLIENT_SECRET: own.secret, GOOGLE_CLIENT_ID: 'made-up-later', GOOGLE_CLIENT_SECRET: googleSecret, INVITE_CLIENT_SECRET: newInvite, TRIPS_CLIENT_SECRET: newTrips, ANDROID_TEST_RETURN: asApp.redirect_uri },
      });
      assert.equal(status, 0, stdout + stderr);
      return stdout + stderr;
    };
    const toPlayed = (id, invitation, trips, changes) => async (own) => (await giveValues({
      at: address, admin: own, google: { id, secret: googleSecret }, invite: invitation, readers: { trips }, testReturn: asApp.redirect_uri, realm: withPlayed, ...changes,
    })).join('\n');
    const provider = () => manage('/volan/identity-provider/instances/google');
    const mapperNames = async () => (await manage('/volan/identity-provider/instances/google/mappers')).map((m) => m.name).sort();
    const linksOf = async () => Object.fromEntries(await Promise.all((await people()).map(async (p) => [p.id, await manage(`/volan/users/${p.id}/federated-identity`)])));
    /** Everybody with number, state and roles, and the published keys. */
    const kept = async (inRealm = 'volan') => ({
      keys: await published(inRealm),
      people: (await Promise.all((await people(inRealm)).map(async (p) => ({ id: p.id, name: p.username, enabled: p.enabled, roles: (await manage(`/${inRealm}/users/${p.id}/role-mappings/realm`)).map((r) => r.name).sort() })))).sort((a, b) => (a.id < b.id ? -1 : 1)),
    });
    /** Name, state and whether a member, in the order of the names. */
    const membersIn = ({ people: all }) => all.map((p) => [p.name, p.enabled, p.roles.includes('member')]).sort(([a], [b]) => a.localeCompare(b));
    const everybody = await kept();

    await check('another client id for the same kind of provider keeps the links of people', async () => {
      assert.deepEqual(membersIn(everybody), [['anna@example.com', true, true], ['ben@example.com', false, true], ['eva@example.com', true, true]]);
      const links = await linksOf();
      assert.equal(links[anna].length, 1);
      await changeValues(toPlayed('made-up-second', passwords.invite, passwords.trips));
      assert.equal((await provider()).config.clientId, 'made-up-second');
      assert.deepEqual(await linksOf(), links);
      assert.equal(claimsOf((await signIn(jar())).access_token).sub, access.sub);
    });
    await check('a realm from before trips and the app gets both clients and the role, also after a run that broke off: the same as in a new realm, and everybody stays and stays signed in', async () => {
      const member = [await manage('/before/roles/member')];
      for (const [person, enabled] of [['anna', true], ['ben', false]]) {
        const id = await manage('/before/users', { method: 'POST', body: { username: `${person}@example.com`, email: `${person}@example.com`, enabled } });
        await manage(`/before/users/${id}/role-mappings/realm`, { method: 'POST', body: member });
      }
      const own = await signIn(jar(), 'anna', 'before');
      const settingsBefore = await manage('/before');
      assert.deepEqual(await manage('/before/clients?clientId=android'), []);
      assert.notDeepEqual(lastingIn(settingsBefore), lastingIn(await manage('/volan')));
      const there = await kept('before');
      assert.deepEqual(membersIn(there), [['anna@example.com', true, true], ['ben@example.com', false, true]]);
      assert.equal((await token(asTrips(passwords.trips), 'before')).status, 401, 'trips is not there yet');

      const inBefore = { realm: { ...withPlayed, realm: 'before' } };
      const breaks = (url, options) => (options.method === 'POST' && url.endsWith('/scope-mappings/realm') ? Promise.reject(new Error('the line broke')) : fetch(url, options));
      await changeValues(async (administrator) => {
        const broken = await toPlayed('made-up', passwords.invite, passwords.trips, { ...inBefore, ask: breaks })(administrator).then(() => assert.fail('it did not break off'), (error) => error.message);
        assert.equal(broken, 'Allowing the client trips its role did not work: the sign-in does not answer');
        return broken;
      });
      assert.deepEqual((await tripsIn('before')).allowed, []);
      await changeValues(toPlayed('made-up', passwords.invite, passwords.trips, inBefore));

      assert.deepEqual(await tripsIn('before'), await tripsIn('volan'));
      assert.deepEqual(await appIn('before'), await appIn('volan'));
      assert.deepEqual(await manage('/before'), { ...settingsBefore, ...lastingIn(await manage('/volan')) }, 'nothing else of the realm changes');
      const said = async (inRealm) => { const { iss, sub, iat, exp, ...rest } = withoutRandom(claimsOf(await tokenOfTrips(passwords.trips, inRealm))); return { ...rest, number: Boolean(sub), minutes: endsAfter(600, { iat, exp }) }; };
      assert.deepEqual(await said('before'), await said('volan'));
      assert.deepEqual(await kept('before'), there);
      const renewed = await token({ grant_type: 'refresh_token', refresh_token: own.refresh_token }, 'before');
      assert.equal(renewed.status, 200, 'the session goes on');
      assert.equal(claimsOf(JSON.parse(renewed.text).access_token).sub, claimsOf(own.access_token).sub);
      const app = await signInApp(jar(), 'anna', 'before');
      const next = await renewApp(app.refresh_token, 'before');
      assert.equal(claimsOf(next.access_token).sub, claimsOf(own.access_token).sub);
      assert.deepEqual(claimsOf(next.access_token).realm_access?.roles, ['member']);
      assert.equal((await token(lasting(app.refresh_token), 'before')).status, 400, 'works only once here too');
    });
    const session = await signIn(jar());
    const appSession = await signInApp();
    await check('from the played provider to the values of Google: the way leads to Google with the new client id', async () => {
      const lives = await token({ grant_type: 'refresh_token', refresh_token: session.refresh_token });
      assert.equal(lives.status, 200, 'the session has to live before');
      session.refresh_token = JSON.parse(lives.text).refresh_token;
      await changeValues(asCommand);
      const own = jar();
      const answer = await call(question(secret() + secret()));
      own.take(answer.headers);
      const next = new URL(answer.headers.get('location'));
      const to = new URL((await call(next.href, { headers: { cookie: own.header(next.pathname) } })).headers.get('location'));
      assert.deepEqual([to.origin, to.searchParams.get('client_id')], ['https://accounts.google.com', 'made-up-later']);
    });
    await check('everybody who was invited is still there with the same number, role and state, and the keys are the same', async () => assert.deepEqual(await kept(), everybody));
    await check('a refresh token that came from the old provider is refused, also in the app', async () => {
      await refused({ grant_type: 'refresh_token', refresh_token: session.refresh_token }, 'invalid_grant');
      await refused(lasting(appSession.refresh_token), 'invalid_grant');
    });
    await check('invitations works with its new secret, not with the old one, and may do no more than before', async () => {
      await refused({ grant_type: 'client_credentials', client_id: 'invitations', client_secret: passwords.invite }, 'unauthorized_client');
      const answer = await token({ grant_type: 'client_credentials', client_id: 'invitations', client_secret: newInvite });
      assert.equal(answer.status, 200, 'the new secret');
      const may = async (path) => (await call(`${address}/admin/realms${path}`, { headers: { authorization: `Bearer ${JSON.parse(answer.text).access_token}` } })).status;
      assert.deepEqual(await Promise.all(['/volan/users', '/volan/clients', '/volan/identity-provider/instances'].map(may)), [200, 403, 403]);
    });
    await check('trips works with its new secret, not with the old one', async () => {
      assert.equal((await token(asTrips(passwords.trips))).status, 401);
      assert.deepEqual(claimsOf(await tokenOfTrips(newTrips)).realm_access?.roles, ['events-reader']);
    });
    await check('the script a second time with the same values leaves the same state', async () => {
      const once = await state();
      await changeValues(asCommand);
      assert.deepEqual(await state(), once);
    });
    /** The warnings that say: the person with this number at the provider was refused, because they are blocked. */
    const refusalsOfBen = () => log().split('\n').filter((line) => /\bWARN +\[org\.keycloak\.events\]/.test(line) && line.includes('error="user_disabled"') && line.includes('identity_provider_identity="ben"'));
    const refusedBefore = refusalsOfBen().length;
    await check('back to the played provider: Anna has the same number, whoever may not come in is refused, and the four mappers are there', async () => {
      await changeValues(toPlayed('made-up', newInvite, newTrips));
      assert.deepEqual(await mapperNames(), asItIs.identityProviderMappers.map((m) => m.name).sort());
      assert.equal((await mapperNames()).length, 4);
      assert.equal(claimsOf((await signIn(jar())).access_token).sub, access.sub);
      for (const person of ['ben', 'sam', 'eva']) assert.equal((await turnedAway(person)).words, refusal.words, person); // blocked, never invited, address not confirmed
      assert.deepEqual(await kept(), everybody);
    });
    await check('the log still says that the blocked person without a link was refused, and why', () => {
      assert.equal(refusalsOfBen().length, refusedBefore + 1);
    });
    await check('every temporary administrator is gone, and no secret or address is in the output of the script or the log of Keycloak', async () => {
      assert.equal(toBeUsed.length, 0);
      const left = (await manage('/master/clients')).map((c) => c.clientId);
      assert.ok(!temporary.some((t) => left.includes(t.id)), left.join());
      const text = [...spoken, log()].join('\n');
      for (const value of [googleSecret, newInvite, newTrips, passwords.invite, passwords.trips, passwords.google, ...temporary.map((t) => t.secret)]) assert.ok(!text.includes(value), 'a secret');
      assert.ok(!/@example\.com/i.test(text), 'an address');
    });
    for (const { reason } of await others) if (reason) throw reason;
    console.log(`${passed} of ${passed + failed} passed after ${Math.round((Date.now() - started) / 1000)} s. Keycloak started in ${first} s and ${second} s. Its memory: ${used}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL  ${error.message}`);
  } finally {
    if (failed) {
      try { console.log(docker('logs', '--tail', '30', name)); } catch { /* it was never started */ }
      process.exitCode = 1;
    }
    for (const args of [...[name, `${name}-without`, `${name}-admin`, `${name}-google`, `${name}-db`].map((one) => ['rm', '--force', '--volumes', one]), ['network', 'rm', name]]) {
      try { docker(...args); } catch { /* it was never started */ }
    }
    rmSync(folder, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
