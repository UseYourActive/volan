// Starts the real Keycloak with the realm of this repository and a database, signs a made-up person in and checks the tokens.
// Usage: node tools/sign-in/try.mjs       Needs Docker. It removes what it started.
// Volan has no passwords, so the person comes from another provider, as later from Google: a second realm plays it. Only
// that one has a password, made here and thrown away.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { signingKey } from '../../../api-gateway/tools/gateway/build.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const base = `${root}sign-in/base/`;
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

/** Where the form of a page sends its answers; null when the page has none. */
export const formOf = (html) => /<form[^>]*\saction="([^"]+)"/.exec(html)?.[1].replaceAll('&amp;', '&') ?? null;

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
  const realm = `${address}/realms/volan`;
  const passwords = { database: secret(), admin: secret(), provider: secret(), anna: secret() };
  const settings = {
    ...settingsOf(readFileSync(`${base}settings.env`, 'utf8')),
    ...settingsOf(readFileSync(`${root}sign-in/overlays/local/addresses.env`, 'utf8')),
    KC_HOSTNAME: address, KC_DB_URL_HOST: `${name}-db`, KC_DB_USERNAME: 'keycloak', KC_DB_PASSWORD: passwords.database,
    // Only here: what runs in a cluster has no administrator.
    KC_BOOTSTRAP_ADMIN_USERNAME: 'try', KC_BOOTSTRAP_ADMIN_PASSWORD: passwords.admin,
  };
  const back = `${settings.WEB_ADDRESS}/signed-in`;

  /** With its own time limit. Not AbortSignal.timeout: its timer lets Node end in the middle. */
  async function call(url, options = {}) {
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(new Error(`${url}: no answer within 15 s`)), 15_000);
    try {
      const response = await fetch(url, { redirect: 'manual', ...options, signal: patience.signal });
      return { status: response.status, headers: response.headers, text: await response.text() };
    } finally { clearTimeout(timer); }
  }

  /** The same limits as in sign-in.yaml: no root, nothing to write except three folders, 1 GB. */
  async function start() {
    const since = Date.now();
    docker('run', '--detach', '--name', name, '--network', name, '--publish', `127.0.0.1:${port}:8080`,
      '--user', '1000:1000', '--read-only', '--memory', '1g', '--memory-swap', '1g', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
      '--tmpfs', '/tmp', '--tmpfs', '/opt/keycloak/data:mode=1777', '--volume', `${base}realm-volan.json:/opt/keycloak/data/import/realm-volan.json:ro`,
      '--volume', '/opt/keycloak/lib/quarkus', // Docker puts a copy of the folder of the image into it
      ...Object.entries(settings).flatMap(([k, v]) => ['--env', `${k}=${v}`]), image, 'start', '--import-realm');
    const until = Date.now() + 120_000;
    for (;;) {
      try { if ((await call(`${realm}/protocol/openid-connect/certs`)).status === 200) return Math.round((Date.now() - since) / 1000); } catch { /* not yet */ }
      if (docker('inspect', '--format', '{{.State.Running}}', name) !== 'true' || Date.now() > until) throw new Error('Keycloak does not start');
      await pause(500);
    }
  }

  let admin;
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

  /** Anna is known at the provider and was invited to Volan. */
  async function people() {
    const person = { username: 'anna', firstName: 'Anna', lastName: 'Muster', email: 'anna@example.com', emailVerified: true, enabled: true };
    await manage('', {
      method: 'POST',
      body: {
        realm: 'provider', enabled: true, users: [{ ...person, credentials: [{ type: 'password', value: passwords.anna }] }],
        clients: [{ clientId: 'volan', secret: passwords.provider, redirectUris: [`${realm}/broker/made-up/endpoint`] }],
      },
    });
    const [there] = await manage('/provider/users?username=anna');
    const at = (host, what) => `${host}/realms/provider/protocol/openid-connect/${what}`;
    const inside = 'http://127.0.0.1:8080';
    await manage('/volan/identity-provider/instances', {
      method: 'POST',
      body: {
        alias: 'made-up', providerId: 'oidc', enabled: true,
        config: {
          clientId: 'volan', clientSecret: passwords.provider, clientAuthMethod: 'client_secret_post', defaultScope: 'openid profile email', syncMode: 'IMPORT',
          issuer: `${address}/realms/provider`, authorizationUrl: at(address, 'auth'), tokenUrl: at(inside, 'token'), jwksUrl: at(inside, 'certs'), useJwksUrl: 'true', validateSignature: 'true',
        },
      },
    });
    const id = await manage('/volan/users', { method: 'POST', body: person });
    await manage(`/volan/users/${id}/role-mappings/realm`, { method: 'POST', body: [await manage('/volan/roles/member')] });
    await manage(`/volan/users/${id}/federated-identity/made-up`, { method: 'POST', body: { identityProvider: 'made-up', userId: there.id, userName: 'anna' } });
    return id;
  }

  const question = (verifier, changes = {}) => {
    const all = {
      client_id: 'web', response_type: 'code', scope: 'openid profile', redirect_uri: back, state: 'state-1', nonce: 'nonce-1',
      ...(verifier ? { code_challenge: challengeOf(verifier), code_challenge_method: 'S256' } : {}), kc_idp_hint: 'made-up', ...changes,
    };
    return `${realm}/protocol/openid-connect/auth?${new URLSearchParams(Object.entries(all).filter(([, v]) => v !== null))}`;
  };

  /** Goes through the pages as a browser: ends at the address of the client, or at a page that leads nowhere. */
  async function browse(url, cookies = jar()) {
    let options = {};
    for (let step = 0; step < 15; step++) {
      const { pathname, origin } = new URL(url);
      assert.equal(origin, address, `leads to ${origin}`);
      const answer = await call(url, { ...options, headers: { cookie: cookies.header(pathname) } });
      cookies.take(answer.headers);
      options = {};
      const to = answer.headers.get('location');
      if (to) {
        if (to.startsWith(settings.WEB_ORIGIN)) return { back: new URL(to), cookies };
        url = new URL(to, url).href;
      } else if (/\stype="password"/.test(answer.text) && pathname.startsWith('/realms/provider/')) {
        url = formOf(answer.text);
        options = { method: 'POST', body: new URLSearchParams({ username: 'anna', password: passwords.anna }) };
      } else return { page: answer, cookies };
    }
    throw new Error('goes round in circles');
  }

  const token = (fields) => call(`${realm}/protocol/openid-connect/token`, { method: 'POST', body: new URLSearchParams({ client_id: 'web', ...fields }) });
  const codeFor = async (verifier, cookies) => {
    const { back: to, page } = await browse(question(verifier), cookies);
    assert.ok(to, `no way back to the client: ${page?.status} ${page?.text.replace(/<[^>]*>|\s+/g, ' ').slice(0, 300)}`);
    assert.equal(to.origin + to.pathname, back);
    assert.equal(to.searchParams.get('state'), 'state-1');
    assert.ok(to.searchParams.get('code'), `no code: ${to.search}`);
    return to.searchParams.get('code');
  };
  async function signIn(cookies) {
    const verifier = secret() + secret();
    const answer = await token({ grant_type: 'authorization_code', code: await codeFor(verifier, cookies), redirect_uri: back, code_verifier: verifier });
    assert.equal(answer.status, 200, answer.text);
    return JSON.parse(answer.text);
  }
  const refused = async (fields, error) => {
    const answer = await token(fields);
    assert.ok(answer.status === 400 || answer.status === 401, `${answer.status}`);
    assert.equal(JSON.parse(answer.text).error, error);
    assert.doesNotMatch(answer.text, /access_token/);
  };
  const published = async () => JSON.parse((await call(`${realm}/protocol/openid-connect/certs`)).text);
  /** Everything of the realm that a second start could change. The order of lists has no meaning. */
  const state = async () => {
    const sorted = (value) => (Array.isArray(value) ? value.map(sorted).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1))
      : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : value);
    return sorted({
      realm: await manage('/volan/partial-export?exportClients=true&exportGroupsAndRoles=true', { method: 'POST' }), users: await manage('/volan/users'), keys: await published(),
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
    const first = await start();
    const anna = await people();
    const cookies = jar();
    let tokens;

    await check('code with PKCE gives a token', async () => { tokens = await signIn(cookies); assert.equal(tokens.token_type, 'Bearer'); });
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
      assert.doesNotMatch(JSON.stringify(withoutRandom(access)), /anna|muster|example\.com/i);
    });
    await check('the name for the header is in the ID token', () => { assert.equal(id.name, 'Anna Muster'); assert.equal(id.sub, anna); assert.equal(id.aud, 'web'); assert.ok(!Object.hasOwn(id, 'email')); });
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
      await refused({ grant_type: 'password', username: 'anna', password: passwords.anna }, 'unauthorized_client');
      const { page } = await browse(question(secret() + secret(), { kc_idp_hint: null }));
      assert.ok(page, 'leads to the client');
      assert.doesNotMatch(page.text, /type="password"|registrations/);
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

    const before = await state();
    const used = docker('stats', '--no-stream', '--format', '{{.MemUsage}}', name);
    docker('stop', '--time', '20', name);
    docker('rm', '--volumes', name);
    admin = undefined;
    const second = await start();
    await check('starting twice with the same database changes nothing', async () => assert.deepEqual(await state(), before));
    await check('and loses no person: the same one signs in, with the same number and the same key', async () => {
      const again = await signIn(jar());
      assert.equal(claimsOf(again.access_token).sub, access.sub);
      assert.ok(signedBy(again.access_token, signingKey(before.keys)));
    });
    await check('signing out leads back to the client, and to no foreign address', async () => {
      const out = (to) => call(`${realm}/protocol/openid-connect/logout?${new URLSearchParams({ id_token_hint: tokens.id_token, post_logout_redirect_uri: to })}`);
      assert.equal((await out('https://foreign.example/')).status, 400);
      const answer = await out(`${settings.WEB_ADDRESS}/`);
      assert.equal(answer.headers.get('location'), `${settings.WEB_ADDRESS}/`, `${answer.status}`);
    });
    console.log(`${passed} of ${passed + failed} passed after ${Math.round((Date.now() - started) / 1000)} s. Keycloak started in ${first} s and ${second} s. Its memory: ${used}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL  ${error.message}`);
  } finally {
    if (failed) {
      try { console.log(docker('logs', '--tail', '30', name)); } catch { /* it was never started */ }
      process.exitCode = 1;
    }
    for (const args of [['rm', '--force', '--volumes', name, `${name}-db`], ['network', 'rm', name]]) {
      try { docker(...args); } catch { /* it was never started */ }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
