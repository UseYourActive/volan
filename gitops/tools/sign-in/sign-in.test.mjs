import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { challengeOf, claimsOf, endsAfter, formOf, imageOf, jar, settingsOf, signedBy, withoutRandom } from './try.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const file = (path) => readFileSync(`${root}sign-in/${path}`, 'utf8');
const realmText = file('base/realm-volan.json');
const realm = JSON.parse(realmText);
const web = realm.clients.find((c) => c.clientId === 'web');

test('the image has a version and a digest', () => {
  assert.match(imageOf(file('base/kustomization.yaml')), /^quay\.io\/keycloak\/keycloak:\d+\.\d+\.\d+@sha256:[0-9a-f]{64}$/);
  assert.throws(() => imageOf('images:\n  - name: keycloak\n    newTag: 1.0.0\n'), /version and digest/);
});

test('settings are read as Kubernetes reads them', () => {
  assert.deepEqual(settingsOf('# a note\nA=1\r\n\nB=-X:Y=50\n'), { A: '1', B: '-X:Y=50' });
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

test('the address of a form is found', () => {
  assert.equal(formOf('<form id="x" class="y" action="http://127.0.0.1/a?b=1&amp;c=2" method="post">'), 'http://127.0.0.1/a?b=1&c=2');
  assert.equal(formOf('<p>nothing</p>'), null);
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
  const names = [];
  JSON.parse(realmText, (key, value) => { names.push(key); return value; });
  assert.deepEqual(names.filter((n) => /secret|password$|credential|privateKey|certificate/i.test(n)), []);
  assert.equal(realm.users, undefined);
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
