import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import {
  changed, chosenSignIn, googleOf, keycloakDatabase, keycloakSecrets, placeOf, repositories, signInFiles, signInOf, standIns, tight, unready, unwell, without,
} from './plan.mjs';

const project = [
  { name: 'my-shop-devtools', kind: 'devtools' }, { name: 'my-shop-documentation', kind: 'documentation' }, { name: 'my-shop-gitops', kind: 'gitops' },
  { name: 'my-shop-orders', kind: 'business-service' }, { name: 'my-shop-api-gateway', kind: 'api-gateway' }, { name: 'my-shop-prices', kind: 'business-service' },
];
const app = (name, sha, { sync = 'Synced', health = 'Healthy', phase = 'Succeeded' } = {}) => ({
  metadata: { name }, spec: { source: { targetRevision: sha } }, status: { sync: { status: sync }, health: { status: health }, operationState: { phase } },
});

test('only what a cluster needs and what is on this computer is taken', () => {
  const found = repositories(project, '/work/my-shop-devtools', (_, path) => !path.endsWith('prices'));
  assert.deepEqual(found.map((r) => r.short), ['gitops', 'orders', 'api-gateway']);
  assert.deepEqual(found.filter(changed).map((r) => r.short), ['orders', 'api-gateway']);
});

test('in a repository of the whole project the parts are its folders', () => {
  const parts = [{ name: 'my-shop-devtools', kind: 'devtools', repo: 'my-shop', folder: '' }, { name: 'my-shop-orders', kind: 'business-service', repo: 'my-shop', folder: 'services/orders' }];
  const [orders] = repositories(parts, resolve('/work/my-shop'), () => true);
  assert.deepEqual([orders.short, orders.folder], ['orders', resolve('/work/my-shop/services/orders')]);
  assert.equal(placeOf(parts[0], resolve('/work/my-shop')), resolve('/work/my-shop'));
});

test('a stand-in plays what does not run here, and stops when it does', () => {
  const orders = { short: 'orders', kind: 'business-service' };
  assert.deepEqual(standIns(['catalog-v1', 'catalog-v2', 'orders-v1'], [orders]), ['alarms', 'catalog', 'login']);
  assert.deepEqual(standIns(['catalog-v1'], [orders, { short: 'catalog', kind: 'business-service' }]), ['alarms', 'login']);
});

test('ready means: the wanted version, applied, tried and healthy', () => {
  const expected = [{ name: 'orders', sha: 'new' }];
  const words = (...apps) => unready(apps, expected).join();
  assert.equal(words(app('orders', 'new'), app('monitoring', 'main')), '');
  assert.match(words(), /not known yet/);
  assert.match(words(app('orders', 'old')), /version before/);
  assert.match(words(app('orders', 'new', { sync: 'OutOfSync' })), /being applied/);
  assert.match(words(app('orders', 'new', { sync: 'OutOfSync', phase: 'Failed' })), /tries again/);
  assert.match(words(app('orders', 'new', { phase: 'Running' })), /running/); // its smoke test
  assert.match(words(app('orders', 'new', { health: 'Progressing' })), /starting/);
  assert.match(words(app('orders', 'new'), app('monitoring', 'main', { health: 'Degraded' })), /monitoring/);
});

test('a program that does not run says why, also when no container of it knows', () => {
  const pod = (status) => unwell({ metadata: { namespace: 'data', name: 'postgres-1' }, status });
  assert.equal(pod({ phase: 'Running', containerStatuses: [{ state: { running: {} } }] }), null);
  assert.equal(pod({ phase: 'Succeeded' }), null);
  assert.equal(pod({ phase: 'Failed', reason: 'Evicted', message: 'The node was low on resource: ephemeral-storage.' }), 'data/postgres-1: Failed Evicted The node was low on resource: ephemeral-storage.');
  assert.match(pod({ phase: 'Pending', conditions: [{ type: 'PodScheduled', status: 'False', reason: 'Unschedulable', message: 'had untolerated taint disk-pressure' }] }), /Unschedulable had untolerated/);
  assert.match(pod({ phase: 'Running', containerStatuses: [{ state: { waiting: { reason: 'CrashLoopBackOff', message: 'back-off' } } }] }), /CrashLoopBackOff/);
});

test('every image of the surroundings has a fixed version', () => {
  const folder = new URL('manifests/', import.meta.url);
  const images = readdirSync(folder).flatMap((f) => [...readFileSync(new URL(f, folder), 'utf8').matchAll(/image: (\S+)/g)].map((m) => m[1]));
  assert.ok(images.length >= 4);
  for (const image of images) assert.match(image, /:[\w.-]*\d|@sha256:/);
});

test('the tests, the compose files and the cluster use the same PostgreSQL', () => {
  // An update from outside changes only the compose file, and then the tests prove nothing about what runs.
  const root = new URL('../../', import.meta.url);
  const files = execFileSync('git', ['ls-files', '-z', '--', '*.yaml', '*.yml', '*.properties'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  const places = files.flatMap((f) => [...readFileSync(new URL(f, root), 'utf8').matchAll(/(?:image: |image-name=)(postgres:\S+)/g)].map((m) => ({ f, image: m[1] })));
  assert.ok(places.some(({ f }) => f === 'tools/local/manifests/postgres.yaml'));
  assert.equal(new Set(places.map(({ image }) => image)).size, 1, places.map(({ f, image }) => `${f}: ${image}`).join('\n'));
});

test('the cluster does not start on a disk that it would fill', () => {
  const GB = 1024 ** 3;
  assert.deepEqual(tight([{ place: 'D:', free: 15 * GB }]), []);
  assert.deepEqual(tight([{ place: 'C:', free: 1.8 * GB }]), ['C: has only 1.8 GB free, and 15 are needed']);
});

test('the sign-in is the played one, until somebody chooses; then it is remembered', () => {
  assert.equal(chosenSignIn([], undefined), 'played');
  assert.equal(chosenSignIn(['--sign-in', 'keycloak'], undefined), 'keycloak');
  assert.equal(chosenSignIn([], 'keycloak'), 'keycloak');
  assert.equal(chosenSignIn(['--sign-in', 'played'], 'keycloak'), 'played');
  for (const wrong of [['--sign-in'], ['--sign-in', 'google'], ['keycloak'], ['--sign-in', 'keycloak', 'more']]) assert.throws(() => chosenSignIn(wrong, undefined), /Usage/);
});

const file = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
/** What the copies get, made from the real files. */
const copies = (kind, address, gateway = 'http://127.0.0.1:8000') => Object.fromEntries(
  Object.entries({ 'api-gateway': 'api-gateway', web: 'web', 'business-service': 'services/garage', gitops: 'gitops' }).flatMap(([part, folder]) =>
    Object.entries(signInFiles({ kind: part }, signInOf(kind, address), { gateway, key: 'the key' })).map(([f, change]) => [`${folder}/${f}`, change(file(`${folder}/${f}`))])));
const LOCAL = 'assembly-kubernetes/overlays/local';

test('with the played sign-in the copies say what the repository says, except the key of this computer', () => {
  const { 'api-gateway/keys/local.pem': key, ...others } = copies('played', 'http://127.0.0.1:8004');
  assert.equal(key, 'the key');
  assert.equal(Object.keys(others).length, 5);
  const said = (f, text) => (f.endsWith('.json') ? JSON.parse(text) : text); // how JSON is indented says nothing
  for (const [f, text] of Object.entries(others)) assert.deepEqual(said(f, text), said(f, file(f)), f);
});

test('with Keycloak the gateway, the services and the client know the same issuer', () => {
  const written = copies('keycloak', 'http://127.0.0.1:9004', 'http://127.0.0.1:9000');
  const issuer = 'http://127.0.0.1:9004/realms/volan';
  assert.equal(JSON.parse(written['api-gateway/environments.json']).local.issuer, issuer);
  assert.equal(JSON.parse(written['api-gateway/environments.json']).prod.issuer, JSON.parse(file('api-gateway/environments.json')).prod.issuer);
  assert.deepEqual(JSON.parse(written[`web/${LOCAL}/config.json`]).signIn, { authority: issuer, clientId: 'web', provider: 'google' });
  assert.match(written[`web/${LOCAL}/environment.conf`], /default "http:\/\/127\.0\.0\.1:9004";/);
  const settings = written[`services/garage/${LOCAL}/settings.env`];
  assert.ok(settings.includes(`TOKEN_ISSUER=${issuer}\n`));
  assert.ok(settings.includes('TOKEN_KEYS_URL=http://sign-in/realms/volan/protocol/openid-connect/certs\n'));
  assert.ok(settings.includes('DB_HOST=postgres.data\n'));
  const addresses = written['gitops/sign-in/overlays/local/addresses.env'];
  for (const line of ['KC_HOSTNAME=http://127.0.0.1:9004', 'WEB_ORIGIN=http://127.0.0.1:9000', 'WEB_ADDRESS=http://127.0.0.1:9000/app']) assert.ok(addresses.split('\n').includes(line), line);
  assert.doesNotMatch(Object.values(written).join(), /local-identity|\/login\/keys/);
});

test('a file that lost the address of the sign-in is reported and not left as it is', () => {
  const [change] = Object.entries(signInFiles({ kind: 'web' }, signInOf('keycloak', 'http://127.0.0.1:8004'), { gateway: '' })).filter(([f]) => f.endsWith('.conf')).map(([, c]) => c);
  assert.throws(() => change('map "" $sign_in {}'), /environment\.conf/);
});

test('the values of Google are read, and a wrong file is reported without its text', () => {
  assert.deepEqual(googleOf('{"clientId": " made-up ", "clientSecret": "hush"}'), { id: 'made-up', secret: 'hush' });
  for (const text of ['{"clientId": "made-up", "clientSecret": hush}', '{"clientSecret": "hush"}', '{"clientId": "hush", "clientSecret": ""}', 'null', '"hush"']) {
    assert.throws(() => googleOf(text), (error) => /google\.json/.test(error.message) && !/hush|made-up/.test(error.message), text);
  }
});

test('Keycloak keeps the secrets it began with; without Google the provider is played', () => {
  let n = 0;
  const chance = () => `chance-${++n}`;
  const google = { id: 'made-up', secret: 'hush' };
  const first = keycloakSecrets({}, null, chance);
  assert.deepEqual([first.played, first.late], [true, false]);
  assert.equal(new Set([first.secrets['sign-in-db'].password, first.secrets['sign-in-invitations']['client-secret'], first.secrets['sign-in-google']['client-secret']]).size, 3);
  assert.deepEqual(keycloakSecrets(first.secrets, null, chance), first);
  assert.deepEqual(keycloakSecrets(first.secrets, google, chance), { ...first, late: true });

  const real = keycloakSecrets({}, google, chance);
  assert.deepEqual([real.played, real.late, real.secrets['sign-in-google']], [false, false, { 'client-id': 'made-up', 'client-secret': 'hush' }]);
  assert.equal(keycloakSecrets(real.secrets, google, chance).late, false);
  assert.deepEqual(keycloakSecrets(real.secrets, { ...google, secret: 'other' }, chance), { ...real, late: true });
  assert.deepEqual(keycloakSecrets(real.secrets, null, chance), { ...real, late: true });
});

test('the database of Keycloak is made only once, and nothing foreign gets into the SQL', () => {
  const sql = keycloakDatabase({ user: 'keycloak', password: 'a_b-c' });
  assert.equal(sql.match(/WHERE NOT EXISTS .*\\gexec$/gm).length, 2);
  assert.throws(() => keycloakDatabase({ user: 'keycloak', password: "x'; DROP" }), /sign-in-db/);
});

test('a hidden value does not reach the screen', () => {
  assert.equal(without('kubectl failed: hush and made-up, hush', ['hush', 'made-up', '']), 'kubectl failed: *** and ***, ***');
});

test('the database stays when its pod goes', () => {
  const manifest = file('tools/local/manifests/postgres.yaml');
  assert.match(manifest, /kind: PersistentVolumeClaim\nmetadata: \{ name: postgres, namespace: data \}/);
  assert.match(manifest, /\{ name: data, persistentVolumeClaim: \{ claimName: postgres \} \}/);
});
