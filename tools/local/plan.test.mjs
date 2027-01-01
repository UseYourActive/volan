import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import {
  ADMINISTRATOR, administratorJob, appIn, changed, chosenSignIn, clientSecrets, clientValues, endOf, firebaseOf, googleOf, handedOver, handsOver, keycloakDatabase, keycloakSecrets,
  markOf, placeOf, providerDuring, providerIn, rememberedOf, repositories, signInFiles, signInOf, standIns, tight, unready, unwell, withFirebase, without,
} from './plan.mjs';
import { settingsOf } from '../../gitops/tools/sign-in/try.mjs';
import { appOf, giveValues } from '../../gitops/tools/sign-in/values.mjs';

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
  const files = execFileSync('git', ['ls-files', '-z', '-co', '--exclude-standard', '--', '*.yaml', '*.yml', '*.properties'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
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

const FIREBASE = { projectId: 'made-up', applicationId: '1:2:android:3', apiKey: 'public', senderId: '2', key: { type: 'service_account', project_id: 'made-up', client_email: 'a@b.example', token_uri: 'https://t.example', private_key: 'hush\nhush' } };

test('the file for the messages of Google is taken whole, and a wrong one is not repeated', () => {
  const { settings, key, secret } = firebaseOf(JSON.stringify(FIREBASE));
  assert.deepEqual(settings, { FIREBASE_PROJECT_ID: 'made-up', FIREBASE_APPLICATION_ID: '1:2:android:3', FIREBASE_API_KEY: 'public', FIREBASE_SENDER_ID: '2' });
  assert.deepEqual([JSON.parse(key), secret], [FIREBASE.key, 'hush\nhush']);
  const { senderId, ...noSender } = FIREBASE;
  const noKey = { ...FIREBASE, key: { ...FIREBASE.key, private_key: '' } };
  const other = { ...FIREBASE, key: { ...FIREBASE.key, project_id: 'another' } };
  for (const [text, why] of [['{hush}', /not JSON/], ['null', /"projectId"/], [JSON.stringify(noSender), /"senderId"/], [JSON.stringify({ ...FIREBASE, apiKey: 'hush\nDB_HOST=x' }), /"apiKey"/],
    [JSON.stringify({ ...FIREBASE, key: 'hush' }), /"project_id"/], [JSON.stringify(noKey), /"private_key"/], [JSON.stringify(other), /another project/]]) {
    assert.throws(() => firebaseOf(text), (error) => why.test(error.message) && /firebase\.json/.test(error.message) && !/hush/.test(error.message), text);
  }
});

test('only the copy of garage gets the values of Google, never the key, and another key starts it again', () => {
  const settings = file(`services/garage/${LOCAL}/settings.env`);
  assert.equal(withFirebase(settings, null), settings);
  assert.equal(withFirebase('DB_HOST=x\n', firebaseOf(JSON.stringify(FIREBASE))), 'DB_HOST=x\n');
  const first = withFirebase(settings, firebaseOf(JSON.stringify(FIREBASE)));
  assert.match(first, /^FIREBASE_PROJECT_ID=made-up$/m);
  assert.match(first, /^FIREBASE_SENDER_ID=2$/m);
  assert.match(first, /^DB_HOST=postgres\.data$/m);
  assert.doesNotMatch(first, /hush/);
  const second = withFirebase(settings, firebaseOf(JSON.stringify({ ...FIREBASE, key: { ...FIREBASE.key, private_key: 'other' } })));
  assert.notEqual(first, second);
});

const chances = () => { let n = 0; return () => `chance-${++n}`; };
const GOOGLE = { id: 'made-up', secret: 'hush' };

test('the file decides who the provider is, and every other secret stays', () => {
  const chance = chances();
  const first = keycloakSecrets({}, null, chance);
  assert.deepEqual([first.played, first.first], [true, true]);
  assert.equal(new Set([first.secrets['sign-in-db'].password, first.secrets['sign-in-invitations']['client-secret'], first.secrets['sign-in-trips']['client-secret'], first.secrets['sign-in-google']['client-secret']]).size, 4);
  assert.deepEqual(keycloakSecrets(first.secrets, null, chance), { ...first, first: false });

  const added = keycloakSecrets(first.secrets, GOOGLE, chance);
  assert.deepEqual(added, { played: false, first: false, secrets: { ...first.secrets, 'sign-in-google': { 'client-id': 'made-up', 'client-secret': 'hush' } } });
  const removed = keycloakSecrets(added.secrets, null, chance);
  assert.equal(removed.played, true);
  assert.doesNotMatch(JSON.stringify(removed.secrets['sign-in-google']), /made-up|hush/);
  assert.deepEqual(removed.secrets['sign-in-db'], first.secrets['sign-in-db']);
});

test('the values are handed over only when Keycloak has others, or nobody knows which', () => {
  const chance = chances();
  const first = keycloakSecrets({}, null, chance);
  const mark = markOf(first);
  assert.equal(handsOver(first, ''), false, 'the first start: the realm is made with them');
  assert.equal(handsOver(keycloakSecrets({ 'sign-in-db': first.secrets['sign-in-db'] }, null, chance), ''), false, 'gitops brings the secret of the database before the first start');
  assert.equal(handsOver(keycloakSecrets(first.secrets, null, chance), mark), false, 'the same values');
  assert.equal(handsOver(keycloakSecrets(first.secrets, null, chance), ''), true, 'a run before broke off');

  const added = keycloakSecrets(first.secrets, GOOGLE, chance);
  assert.equal(handsOver(added, mark), true, 'the file was added');
  // The secrets are in the cluster before Keycloak has the values, so a run that broke off is known only by its mark
  assert.equal(handsOver(keycloakSecrets(added.secrets, GOOGLE, chance), mark), true, 'broken off after the secrets');
  const real = markOf(added);
  assert.equal(handsOver(keycloakSecrets(added.secrets, GOOGLE, chance), real), false);
  for (const other of [{ ...GOOGLE, id: 'other' }, { ...GOOGLE, secret: 'other' }, null]) assert.equal(handsOver(keycloakSecrets(added.secrets, other, chance), real), true, JSON.stringify(other));
  const invitations = { ...added.secrets, 'sign-in-invitations': { 'client-secret': 'other' } };
  assert.equal(handsOver(keycloakSecrets(invitations, GOOGLE, chance), real), true, 'another secret of invitations');
  const trips = { ...added.secrets, 'sign-in-trips': { 'client-secret': 'other' } };
  assert.equal(handsOver(keycloakSecrets(trips, GOOGLE, chance), real), true, 'another secret of trips');
  assert.match(real, /^[0-9a-f]{64}$/); // and so none of the values
});

test('a cluster from before the client trips gets its secret once, and hands it over once', () => {
  const chance = chances();
  const { 'sign-in-trips': trips, ...before } = keycloakSecrets({}, null, chance).secrets;
  // The mark as it was made then: without the secret of trips
  const mark = createHash('sha256').update(JSON.stringify([true, before['sign-in-google']['client-id'], before['sign-in-google']['client-secret'], before['sign-in-invitations']['client-secret']])).digest('hex');
  const next = keycloakSecrets(before, null, chance);
  assert.equal(next.first, false);
  assert.ok(next.secrets['sign-in-trips']['client-secret']);
  assert.notEqual(next.secrets['sign-in-trips']['client-secret'], trips['client-secret']);
  assert.deepEqual({ ...next.secrets, 'sign-in-trips': undefined }, { ...before, 'sign-in-trips': undefined });
  assert.equal(handsOver(next, mark), true);
  const further = keycloakSecrets(next.secrets, null, chance);
  assert.deepEqual(further.secrets, next.secrets);
  assert.equal(handsOver(further, markOf(next)), false);
});

test('a cluster from before the client of the app, or with another one, gets it once', () => {
  const realm = JSON.parse(file('gitops/sign-in/base/realm-volan.json'));
  const before = keycloakSecrets({}, null, chances());
  const next = { ...before, first: false, app: appOf(realm, 'made.up:/') };
  assert.equal(handsOver(next, markOf(before)), true);
  assert.equal(handsOver(next, markOf(next)), false);
  for (const other of [appOf(realm), appOf({ ...realm, offlineSessionIdleTimeout: 1 }, 'made.up:/')]) assert.equal(handsOver({ ...next, app: other }, markOf(next)), true);
});

test('the cluster knows the test build of the app from the files of gitops, and hands both over', () => {
  const { app, testReturn } = appIn((name) => file(`gitops/${name}`), { appOf, settingsOf });
  assert.equal(testReturn, 'com.volan.app.test:/signed-in');
  assert.deepEqual(app.client.redirectUris, ['com.volan.app:/signed-in', testReturn]);
  assert.equal(clientValues({ ...keycloakSecrets({}, null, chances()), app, testReturn }).testReturn, testReturn);

  const released = appIn((name) => (name.endsWith('.env') ? 'KC_HOSTNAME=made-up' : file(`gitops/${name}`)), { appOf, settingsOf });
  assert.deepEqual([released.testReturn, released.app.client.redirectUris], [undefined, ['com.volan.app:/signed-in']]);
});

test('each client is handed its own secret, and none of them reaches the screen', () => {
  const { secrets } = keycloakSecrets({}, GOOGLE, chances());
  const [invite, trips] = ['sign-in-invitations', 'sign-in-trips'].map((name) => secrets[name]['client-secret']);
  assert.deepEqual(clientValues({ secrets, testReturn: 'made.up:/' }), { google: GOOGLE, invite, readers: { trips }, testReturn: 'made.up:/' });
  assert.deepEqual(new Set(clientSecrets(secrets)), new Set([GOOGLE.secret, invite, trips]));
});

/** What of the deployment `sign-in` the Job takes, as the cluster gives it. */
const signIn = () => {
  const mounts = ['program', 'data', 'realm', 'start', 'tmp'];
  const variable = (name) => ({ name, valueFrom: { secretKeyRef: { name: 'some', key: 'some' } } });
  return {
    metadata: { namespace: 'volan-local', name: 'sign-in' },
    spec: { template: { metadata: { labels: { app: 'sign-in' } }, spec: {
      securityContext: { runAsNonRoot: true, runAsUser: 1000 }, initContainers: [{ name: 'program', image: 'keycloak:1' }],
      containers: [{
        name: 'keycloak', image: 'keycloak:1', command: ['sh', '/start/start.sh'], ports: [{ containerPort: 8080 }], readinessProbe: {}, envFrom: [{ configMapRef: { name: 'sign-in-settings' } }],
        env: ['KC_DB_USERNAME', 'KC_DB_PASSWORD', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'INVITE_CLIENT_SECRET'].map(variable), resources: { limits: { memory: '1Gi' } },
        securityContext: { allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: { drop: ['ALL'] } }, volumeMounts: mounts.map((name) => ({ name, mountPath: `/${name}` })),
      }],
      volumes: mounts.map((name) => ({ name, emptyDir: {} })),
    } } },
  };
};

test('the Job for the temporary administrator is as careful as the sign-in, and nobody is sent to it', () => {
  const deployment = signIn();
  const job = administratorJob(deployment);
  const { spec, metadata } = job.spec.template;
  const [{ image, command, env, envFrom, resources, securityContext, volumeMounts, ...rest }] = spec.containers;
  const from = deployment.spec.template.spec;
  assert.equal(spec.securityContext.runAsNonRoot, true);
  assert.deepEqual([spec.securityContext, spec.initContainers, securityContext, image, envFrom], [from.securityContext, from.initContainers, from.containers[0].securityContext, 'keycloak:1', from.containers[0].envFrom]);
  assert.equal(resources.limits.memory, '512Mi');
  assert.equal(spec.automountServiceAccountToken, false);
  assert.notEqual(metadata.labels.app, 'sign-in');
  assert.deepEqual(Object.keys(rest), ['name']); // no port and no probe
  assert.deepEqual(env.map((e) => e.name), ['KC_DB_USERNAME', 'KC_DB_PASSWORD', 'ADMIN_CLIENT_ID', 'ADMIN_CLIENT_SECRET']);
  assert.ok(env.every((e) => e.valueFrom && !e.value) && env.slice(2).every((e) => e.valueFrom.secretKeyRef.name === ADMINISTRATOR)); // no value in the Job
  assert.deepEqual([volumeMounts, spec.volumes].map((all) => all.map((v) => v.name)), [['program', 'data', 'tmp'], ['program', 'data', 'tmp']]);
  assert.deepEqual([job.spec.backoffLimit, spec.restartPolicy], [0, 'Never']); // a second try would find the name taken
  assert.ok(job.spec.activeDeadlineSeconds && job.spec.ttlSecondsAfterFinished);
  assert.ok(command.includes('--client-secret:env=ADMIN_CLIENT_SECRET'));
});

test('a Job ends in one of two ways', () => {
  const job = (...conditions) => ({ status: { conditions } });
  assert.equal(endOf({}), undefined);
  assert.equal(endOf(job({ type: 'SuccessCriteriaMet', status: 'True' }, { type: 'Complete', status: 'False' })), undefined);
  assert.equal(endOf(job({ type: 'Complete', status: 'True' })), 'Complete');
  assert.equal(endOf(job({ type: 'FailureTarget', status: 'True' }, { type: 'Failed', status: 'True' })), 'Failed');
});

test('who has to sign in again is told so, with the words of values.mjs', () => {
  const said = [...file('gitops/tools/sign-in/values.mjs').matchAll(/'(Google has [^']+)'/g)].map((m) => m[1]);
  assert.equal(said.length, 2);
  assert.match(handedOver([said[0]], false, 'played'), /changed to Google .*everybody has to sign in again$/);
  assert.match(handedOver([said[0]], true, 'google'), /changed to the page that plays Google, and everybody has to sign in again$/);
  assert.match(handedOver([said[0]], false, 'google'), /sign in again/, 'the provider was gone');
  assert.doesNotMatch(handedOver([said[1]], false, 'google'), /sign in again/);
});

/** What `giveValues` needs of the realm file for the app. */
const pick = ({ clients, scopeMappings, revokeRefreshToken, refreshTokenMaxReuse, offlineSessionIdleTimeout }) => ({ clients, scopeMappings, revokeRefreshToken, refreshTokenMaxReuse, offlineSessionIdleTimeout });

test('when a run broke off after the sessions ended, the next one says that everybody has to sign in again', async () => {
  const mapper = { name: 'first name', identityProviderAlias: 'google' };
  const realm = { realm: 'volan', identityProviders: [{ alias: 'google', providerId: 'google', config: {} }], identityProviderMappers: [mapper], ...pick(JSON.parse(file('gitops/sign-in/base/realm-volan.json'))) };
  let provider = { alias: 'google', providerId: 'oidc' };
  let works = false;
  let ended = 0;
  const ask = async (address, { method, body }) => {
    const { pathname } = new URL(address);
    const answer = (status, value) => new Response(value === undefined ? null : JSON.stringify(value), { status });
    if (pathname.endsWith('/token')) return answer(200, { access_token: 'made-up', expires_in: 60 });
    if (pathname.endsWith('/clients')) return answer(200, ['invitations', 'temporary', 'android'].map((clientId) => ({ id: clientId, clientId })));
    if (pathname.endsWith('/mappers')) return method === 'GET' ? answer(200, []) : answer(works ? 201 : 500);
    if (pathname.endsWith('/scope-mappings/realm')) return answer(200, [{ name: 'member' }]);
    if (pathname.endsWith('/logout-all')) ended++;
    if (pathname.includes('/identity-provider/') && method === 'GET') return answer(provider ? 200 : 404, provider);
    if (pathname.endsWith('/google') && method === 'DELETE') provider = null;
    if (pathname.endsWith('/instances')) provider = JSON.parse(body);
    return answer(204);
  };
  const give = () => giveValues({ at: 'http://sign-in', admin: { id: 'temporary', secret: 'made-up' }, google: GOOGLE, invite: 'made-up', readers: {}, realm, ask });
  const first = keycloakSecrets({}, null, chances());
  let last = rememberedOf(first).provider;
  last = providerDuring(last, false);
  await assert.rejects(give, /first name/);
  assert.equal(ended, 1);
  works = true;
  const said = await give();
  assert.doesNotMatch(said.join(), /sign in again/); // it knows only its own run
  assert.match(handedOver(said, false, last), /changed to Google .*everybody has to sign in again$/);
  assert.match(handedOver(said, true, last), /sign in again/, 'also when the file was changed back meanwhile');

  // Stopped before that, nothing has changed yet, and the kind from before is still remembered
  assert.match(handedOver(said, false, 'played'), /sign in again/);
  assert.doesNotMatch(handedOver(said, true, 'played'), /sign in again/);
  assert.equal(providerDuring('google', false), 'google', 'other values of Google end no session');
  assert.deepEqual([providerIn({}), providerIn(first.secrets), providerIn(keycloakSecrets(first.secrets, GOOGLE, chances()).secrets)], [undefined, 'played', 'google']);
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
