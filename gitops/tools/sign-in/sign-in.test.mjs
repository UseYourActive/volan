import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { challengeOf, claimsOf, endsAfter, errorPageOf, imageOf, jar, played, settingsOf, signedBy, withoutRandom, wordsOf } from './try.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const file = (path) => readFileSync(`${root}sign-in/${path}`, 'utf8');
const realmText = file('base/realm-volan.json');
const realm = JSON.parse(realmText);
const web = realm.clients.find((c) => c.clientId === 'web');
const trips = realm.clients.find((c) => c.clientId === 'trips');
const android = realm.clients.find((c) => c.clientId === 'android');

test('the image has a version and a digest', () => {
  assert.match(imageOf(file('base/kustomization.yaml')), /^quay\.io\/keycloak\/keycloak:\d+\.\d+\.\d+@sha256:[0-9a-f]{64}$/);
  assert.throws(() => imageOf('images:\n  - name: keycloak\n    newTag: 1.0.0\n'), /version and digest/);
});

test('settings are read as Kubernetes reads them', () => {
  assert.deepEqual(settingsOf('# a note\nA=1\r\n\nB=-X:Y=50\n'), { A: '1', B: '-X:Y=50' });
});

test('only the logger that would write the address of a blocked person has another level', () => {
  assert.deepEqual(settingsOf(file('base/settings.env')).KC_LOG_LEVEL?.split(',').sort(), ['info', 'org.keycloak.services:error']);
});

test('PKCE is calculated as the standard says', () => {
  // The example of RFC 7636, appendix B
  assert.equal(challengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});

test('a token is read, and only the right key fits', () => {
  const own = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const make = (alg) => {
    const text = [{ alg }, { sub: 'ü-1' }].map((v) => Buffer.from(JSON.stringify(v)).toString('base64url')).join('.');
    return `${text}.${sign('RSA-SHA256', Buffer.from(text), own.privateKey).toString('base64url')}`;
  };
  assert.deepEqual(claimsOf(make('RS256')), { sub: 'ü-1' });
  assert.equal(signedBy(make('RS256'), own.publicKey), true);
  assert.equal(signedBy(make('RS256'), other.publicKey), false);
  assert.equal(signedBy(make('RS512'), own.publicKey), false);
});

test('ten minutes are ten minutes, also when a new second begins in between', () => {
  assert.equal(realm.accessTokenLifespan, 600);
  assert.deepEqual([599, 600, 601, 602].map((s) => endsAfter(600, { iat: 1000, exp: 1000 + s })), [false, true, true, false]);
});

test('a random number is no name', () => {
  assert.deepEqual(withoutRandom({ sub: '1', name: 'Anna', jti: 'x-anna', sid: 'yANNAz' }), { sub: '1', name: 'Anna' });
});

test('the words of a page are what somebody reads', () => {
  assert.equal(wordsOf('<h1 class="x">We are\n sorry</h1><script>const a = 1;</script><p>Not <b>you</b></p>'), 'We are sorry Not you');
});

test('of an error page its language, title, text and link are read', () => {
  const page = '<html class="a" lang="bg"><h1 id="kc-page-title">\n Не </h1><div id="kc-error-message"><p class="instruction">Защо</p><p><a id="backToApplication" href="http://a/b?c=1&amp;d=2">Назад</a></p></div></html>';
  assert.deepEqual(errorPageOf(page), { lang: 'bg', title: 'Не', text: 'Защо', link: 'Назад', to: 'http://a/b?c=1&d=2' });
  assert.deepEqual(errorPageOf('<p>x</p>'), { lang: undefined, title: undefined, text: undefined, link: undefined, to: undefined });
});

test('the played provider is Google in everything but its place', () => {
  const own = played(realm, 'http://127.0.0.1:1', 'http://inside');
  const [now, before] = [own, realm].map((r) => r.identityProviders[0]);
  assert.equal(now.providerId, 'oidc');
  assert.equal(before.providerId, 'google');
  assert.deepEqual({ ...now, providerId: 'google', config: before.config }, before);
  for (const [name, value] of Object.entries(before.config)) assert.equal(now.config[name], value);
  assert.throws(() => played({ identityProviders: [] }, '', ''), /no Google/);
});

test('only somebody who is in the realm and whose address is confirmed gets in with Google, and nobody is made', () => {
  const [google] = realm.identityProviders;
  const flow = realm.authenticationFlows.find((f) => f.alias === google.firstBrokerLoginFlowAlias);
  assert.deepEqual(flow.authenticationExecutions.map((e) => [e.authenticator, e.requirement]), [['idp-detect-existing-broker-user', 'REQUIRED'], ['idp-auto-link', 'REQUIRED']]);
  assert.deepEqual([google.trustEmail, google.config.filteredByClaim, google.config.claimFilterName, google.config.claimFilterValue], [false, 'true', 'email_verified', 'true']);
  assert.equal(realm.registrationAllowed, false);
});

/** The messages of Keycloak for: not invited, address not confirmed, blocked. */
const REFUSALS = ['federatedIdentityUnavailableMessage', 'federatedIdentityUnmatchedEssentialClaimMessage', 'accountDisabledMessage'];

test('whatever the reason of a refusal is, the page says the same, in each language', () => {
  const { en, bg } = realm.localizationTexts;
  for (const texts of [en, bg]) {
    const said = REFUSALS.map((name) => texts[name]);
    assert.ok(said.every(Boolean), 'a text is missing, so Keycloak would say its own');
    assert.equal(new Set(said).size, 1);
    for (const other of ['access-denied-when-idp-auth', 'cookieNotFoundMessage']) assert.doesNotMatch(texts[other], /invite|покан/i); // nobody was refused there
  }
  assert.match(en[REFUSALS[0]], /only for people who were invited/);
  assert.match(bg[REFUSALS[0]], /само за поканени хора/);
});

test('Keycloak speaks the languages of the client, and has the same messages in each', () => {
  assert.deepEqual([realm.internationalizationEnabled, realm.supportedLocales, realm.defaultLocale], [true, ['en', 'bg'], 'en']);
  const { en, bg, ...more } = realm.localizationTexts;
  assert.deepEqual(more, {});
  const { errorTitle, ...others } = bg; // Keycloak has an English title of its own
  assert.ok(errorTitle);
  assert.deepEqual(Object.keys(others).sort(), Object.keys(en).sort());
  for (const [name, text] of Object.entries(bg)) if (name !== 'locale_en') assert.match(text, /[а-я]/, name);
  for (const text of [en, bg].flatMap((texts) => Object.values(texts))) assert.doesNotMatch(text, /'/); // Keycloak would swallow it
});

test('from every error page a link leads back to the client, which knows the word in it', () => {
  assert.equal(web.baseUrl, '${WEB_ADDRESS}/signed-in?error=sign_in_ended');
  assert.match(readFileSync(new URL('../../../web/src/app/core/sign-in/sign-in.ts', import.meta.url), 'utf8'), /'sign_in_ended'/);
});

test('Google, invitations and trips are offered only with their values', () => {
  const script = file('base/start.sh').replace(/^exec .*$/m, 'echo "$GOOGLE_ENABLED $INVITE_ENABLED $TRIPS_ENABLED"');
  const says = (env) => execFileSync('sh', ['-c', script], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } }).trim();
  assert.equal(says({}), 'false false false');
  assert.equal(says({ GOOGLE_CLIENT_ID: 'a' }), 'false false false');
  assert.equal(says({ GOOGLE_CLIENT_SECRET: 'b', GOOGLE_CLIENT_ID: '' }), 'false false false');
  assert.equal(says({ GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b' }), 'true false false');
  assert.equal(says({ INVITE_CLIENT_SECRET: 'c' }), 'false true false');
  assert.equal(says({ TRIPS_CLIENT_SECRET: 'd' }), 'false false true');
  assert.equal(says({ TRIPS_CLIENT_SECRET: '' }), 'false false false');
});

test('trips is a service that may only read events: its secret is its only way in, and nobody else may have the role', () => {
  assert.deepEqual(realm.clients.map((c) => c.clientId), ['web', 'android', 'invitations', 'trips', 'admin-cli']);
  const { protocolMappers, name, ...settings } = trips;
  assert.deepEqual(settings, {
    clientId: 'trips', protocol: 'openid-connect', enabled: '${TRIPS_ENABLED:false}', publicClient: false, secret: '${TRIPS_CLIENT_SECRET}', serviceAccountsEnabled: true,
    standardFlowEnabled: false, implicitFlowEnabled: false, directAccessGrantsEnabled: false, fullScopeAllowed: false, defaultClientScopes: ['basic'], optionalClientScopes: [],
    // They do nothing without a browser. Keycloak adds some by itself, others at the import than through its interface, so all of them are said
    attributes: { 'backchannel.logout.session.required': 'true', 'backchannel.logout.revoke.offline.tokens': 'false', 'post.logout.redirect.uris': '+' },
  });
  assert.deepEqual(protocolMappers, web.protocolMappers); // garage reads both tokens the same way
  assert.deepEqual(realm.scopeMappings, [{ client: 'web', roles: ['member'] }, { client: 'android', roles: ['member'] }, { client: 'trips', roles: ['events-reader'] }]);
  assert.deepEqual(realm.roles.realm.map((r) => [r.name, r.composites]), [['member', undefined], ['events-reader', undefined], ['default-roles-volan', undefined]]);
  assert.match(file('base/sign-in.yaml'), /name: TRIPS_CLIENT_SECRET\n\s+valueFrom: \{ secretKeyRef: \{ name: sign-in-trips, key: client-secret, optional: true \} \}/);
});

test('the app has only code with PKCE, its own address and the rights of web, and it alone may stay signed in', () => {
  const { protocolMappers, name, redirectUris, ...settings } = android;
  assert.deepEqual(settings, { // no baseUrl: Keycloak does not start with one that is no web address
    clientId: 'android', protocol: 'openid-connect', publicClient: true, standardFlowEnabled: true, implicitFlowEnabled: false, directAccessGrantsEnabled: false,
    serviceAccountsEnabled: false, consentRequired: false, fullScopeAllowed: false, webOrigins: [],
    // The last three as for trips: Keycloak adds others at the import than through its interface
    attributes: { 'pkce.code.challenge.method': 'S256', 'backchannel.logout.session.required': 'true', 'backchannel.logout.revoke.offline.tokens': 'false', 'post.logout.redirect.uris': '+' },
    defaultClientScopes: ['basic'], optionalClientScopes: ['profile', 'offline_access'],
  });
  const [audience, roles, ...more] = protocolMappers;
  assert.deepEqual([audience, roles], web.protocolMappers); // the services read both tokens the same way
  assert.deepEqual(more.map((m) => m.config), [{ role: 'offline_access', 'new.role.name': 'keycloak.offline_access' }]); // so that it is not among the roles of the token
  assert.deepEqual(realm.clients.filter((c) => [c.defaultClientScopes, c.optionalClientScopes].flat().includes('offline_access')).map((c) => c.clientId), ['android']);
  assert.ok(![...realm.defaultDefaultClientScopes, ...realm.defaultOptionalClientScopes].includes('offline_access'));
});

test('60 days without use end the sign-in of the app, and a refresh token works once', () => {
  assert.deepEqual([realm.offlineSessionIdleTimeout, realm.revokeRefreshToken, realm.refreshTokenMaxReuse], [60 * 24 * 60 * 60, true, 0]);
});

test('the test build of the app may come back only in the environment local', () => {
  assert.deepEqual(android.redirectUris, ['com.volan.app:/signed-in', '${ANDROID_TEST_RETURN:com.volan.app:/signed-in}']); // without a value the same address twice
  const files = execFileSync('git', ['grep', '--files-with-matches', '--fixed-strings', '-e', 'com.volan.app.test', '-e', 'ANDROID_TEST_RETURN=', '--', 'sign-in', 'apps', 'bootstrap'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(files, ['sign-in/overlays/local/addresses.env']);
  assert.equal(settingsOf(file('overlays/local/addresses.env')).ANDROID_TEST_RETURN, 'com.volan.app.test:/signed-in');
});

test('cookies go only to their path, and end', () => {
  const cookies = jar();
  const take = (...lines) => cookies.take(new Headers(lines.map((l) => ['set-cookie', l])));
  take('S=1; Path=/realms/volan/; HttpOnly', 'S=2; Path=/realms/provider/');
  assert.equal(cookies.header('/realms/volan/x'), 'S=1');
  assert.equal(cookies.header('/realms/provider/x'), 'S=2');
  take('S=; Path=/realms/volan/; Max-Age=0');
  assert.equal(cookies.header('/realms/volan/x'), '');
});

test('the realm file holds nothing secret, no person and no fixed address', () => {
  const secrets = []; // every one of them: two clients have the same name for theirs
  JSON.parse(realmText, (key, value) => { if (/secret|password$|credential|privateKey|certificate/i.test(key)) secrets.push([key, value]); return value; });
  // Only the names of values that come from the environment
  assert.deepEqual(secrets, [['clientSecret', '${GOOGLE_CLIENT_SECRET}'], ['secret', '${INVITE_CLIENT_SECRET}'], ['secret', '${TRIPS_CLIENT_SECRET}']]);
  // Not persons: what the command for invitations and the reader of events may do, and nothing more
  assert.deepEqual(realm.users, [
    { username: 'service-account-invitations', enabled: true, serviceAccountClientId: 'invitations', clientRoles: { 'realm-management': ['manage-users'] } },
    { username: 'service-account-trips', enabled: true, serviceAccountClientId: 'trips', realmRoles: ['events-reader'] }]);
  assert.doesNotMatch(realmText, /\w@\w/);
  assert.doesNotMatch(realmText, /https?:/);
});

test('only the addresses of the environment, and no star', () => {
  assert.deepEqual([web.redirectUris, web.webOrigins, web.attributes['post.logout.redirect.uris']], [['${WEB_ADDRESS}/signed-in'], ['${WEB_ORIGIN}'], '${WEB_ADDRESS}/']);
  const { WEB_ADDRESS, WEB_ORIGIN } = settingsOf(file('overlays/local/addresses.env'));
  assert.equal(new URL(WEB_ADDRESS).origin, WEB_ORIGIN);
});

test('Kubernetes starts it without root, with files it cannot change and at most 1 GB', () => {
  const yaml = execFileSync('kubectl', ['kustomize', `${root}sign-in/overlays/local`], { encoding: 'utf8' });
  const deployment = yaml.split(/^---$/m).find((d) => /^kind: Deployment$/m.test(d));
  const count = (pattern) => deployment.match(pattern)?.length ?? 0;
  const images = [...deployment.matchAll(/^\s+image: (\S+)$/gm)].map((m) => m[1]);
  assert.deepEqual(images, Array(2).fill(imageOf(file('base/kustomization.yaml'))));
  assert.match(deployment, /runAsNonRoot: true/);
  assert.match(deployment, /runAsUser: 1000\n/);
  for (const each of [/readOnlyRootFilesystem: true/g, /allowPrivilegeEscalation: false/g, /drop:\n\s+- ALL/g]) assert.equal(count(each), 2, String(each));
  const limits = [...deployment.matchAll(/limits:\n\s+memory: (\d+)(Mi|Gi)$/gm)].map(([, n, unit]) => n * (unit === 'Gi' ? 1024 : 1));
  assert.equal(limits.length, 2);
  assert.ok(limits.every((mb) => mb <= 1024), limits.join());
});

test('on this computer the sign-in takes only its own port, not port 80 of the gateway', () => {
  const yaml = execFileSync('kubectl', ['kustomize', `${root}sign-in/overlays/local`], { encoding: 'utf8' });
  const outside = yaml.split(/^---$/m).filter((d) => /^kind: Service$/m.test(d) && /^ {2}type: LoadBalancer$/m.test(d));
  assert.deepEqual(outside.flatMap((d) => [...d.matchAll(/^ +(?:- )?port: (\d+)$/gm)].map((m) => m[1])), ['8004']);
});
