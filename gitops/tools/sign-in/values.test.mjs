import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { played } from './try.mjs';
import { appOf, decide, giveValues, readerOf, valuesOf, wantedOf } from './values.mjs';

const realm = JSON.parse(readFileSync(new URL('../../sign-in/base/realm-volan.json', import.meta.url), 'utf8'));
const env = {
  SIGN_IN_ADDRESS: 'http://k/', ADMIN_CLIENT_ID: 'temporary', ADMIN_CLIENT_SECRET: 'secret-of-admin',
  GOOGLE_CLIENT_ID: 'new-id', GOOGLE_CLIENT_SECRET: 'secret-of-google', INVITE_CLIENT_SECRET: 'secret-of-invite', TRIPS_CLIENT_SECRET: 'secret-of-trips',
};
const MAPPERS = realm.identityProviderMappers.map((m) => m.name);
const PROVIDERS = '/volan/identity-provider/instances';

const READER = { id: 'r', name: 'events-reader' };
const EVERYBODY = { id: 'd', name: 'default-roles-volan' };
/** What a realm has of the reader `trips`: everything, or with `changes` less of it. */
const withTrips = (changes = {}) => ({ role: READER, client: { id: 'c', clientId: 'trips', secret: 'old', enabled: false, name: 'kept' }, scope: [READER], roles: [READER], ...changes });
const withoutTrips = { role: null, client: null, scope: [], roles: [] };
const CLIENT = '/volan/clients/c';
const ACCOUNT = '/volan/users/s/role-mappings/realm';

const MEMBER = { id: 'm', name: 'member' };
const APP = '/volan/clients/a';
/** What a realm has of the app: everything, or with `changes` less of it. */
const withApp = (changes = {}) => ({ client: { id: 'a', clientId: 'android', redirectUris: ['old:/'], attributes: { kept: 'yes' }, protocolMappers: [{ id: 'n' }] }, scope: [MEMBER], ...changes });
const withoutApp = { client: null, scope: [] };

/** Plays Keycloak with a state, as far as the script needs it. `faults` has answers for "METHOD path" instead of the right one. */
function keycloak({ provider = null, mappers = [], trips = withTrips(), app = withApp(), faults = {} } = {}) {
  const here = { trips: { ...trips }, app: { ...app }, realm: {}, provider, mappers: [...mappers], invitations: { id: 'i', clientId: 'invitations', secret: 'old', enabled: false, name: 'kept' }, temporary: true, tokens: 0 };
  const asked = [];
  const answer = (method, path, body) => {
    const ok = (value) => [200, value];
    switch (`${method} ${path}`) {
      case 'GET /volan/clients?clientId=invitations': return ok([here.invitations]);
      case 'PUT /volan/clients/i': here.invitations = body; return [204];
      case 'GET /volan/roles/events-reader': return here.trips.role ? ok(here.trips.role) : [404, {}];
      case 'POST /volan/roles': here.trips.role = { ...body, id: 'r' }; return [201];
      case 'GET /volan/clients?clientId=trips': return ok(here.trips.client ? [here.trips.client] : []);
      case 'PUT /volan': here.realm = body; return [204];
      case 'GET /volan/clients?clientId=android': return ok(here.app.client ? [here.app.client] : []);
      case `PUT ${APP}`: here.app.client = body; return [204];
      case `GET ${APP}/scope-mappings/realm`: return ok(here.app.scope);
      case `POST ${APP}/scope-mappings/realm`: here.app.scope = [...here.app.scope, ...body]; return [204];
      case 'GET /volan/roles/member': return ok(MEMBER);
      case 'POST /volan/clients':
        if (body.clientId === 'android') { here.app.client = { ...body, id: 'a' }; return [201]; }
        here.trips.client = { ...body, id: 'c' }; here.trips.roles = [EVERYBODY]; return [201]; // as the real one does
      case `PUT ${CLIENT}`: here.trips.client = body; return [204];
      case `GET ${CLIENT}/scope-mappings/realm`: return ok(here.trips.scope);
      case `POST ${CLIENT}/scope-mappings/realm`: here.trips.scope = [...here.trips.scope, ...body]; return [204];
      case `GET ${CLIENT}/service-account-user`: return ok({ id: 's' });
      case `GET ${ACCOUNT}`: return ok(here.trips.roles);
      case `POST ${ACCOUNT}`: here.trips.roles = [...here.trips.roles, ...body]; return [204];
      case `DELETE ${ACCOUNT}`: here.trips.roles = here.trips.roles.filter((r) => !body.some((b) => b.id === r.id)); return [204];
      case `GET ${PROVIDERS}/google`: return here.provider ? ok(here.provider) : [404, {}];
      case `GET ${PROVIDERS}/google/mappers`: return ok(here.mappers);
      case `PUT ${PROVIDERS}/google`: here.provider = body; return [204];
      case `DELETE ${PROVIDERS}/google`: here.provider = null; here.mappers = []; return [204];
      case 'POST /volan/logout-all': here.endedWithout = here.provider === null; return [200, {}];
      case `POST ${PROVIDERS}`: here.provider = body; return [201];
      case `POST ${PROVIDERS}/google/mappers`: here.mappers.push(body); return here.provider ? [201] : [404];
      case 'GET /master/clients?clientId=temporary': return ok(here.temporary ? [{ id: 't', clientId: 'temporary' }] : []);
      case 'DELETE /master/clients/t': here.temporary = false; return [204];
      default: throw new Error(`Nobody plays ${method} ${path}`);
    }
  };
  const ask = async (url, { method, body }) => {
    const path = new URL(url).href.replace('http://k', '').replace('/admin/realms', '');
    const token = path.endsWith('/token');
    if (token) here.tokens += 1;
    else asked.push(`${method} ${path}`);
    const fault = faults[token ? 'token' : `${method} ${path}`];
    if (fault instanceof Error) throw fault;
    const [status, value] = fault ?? (token ? [200, { access_token: 'secret-token', expires_in: 60 }] : answer(method, path, body && JSON.parse(body)));
    return { status, text: async () => (typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value)) };
  };
  const run = (changes = {}) => giveValues({ ...valuesOf(env), realm, ask, ...changes });
  return { here, asked, run, changes: () => asked.filter((a) => !a.startsWith('GET')) };
}
const fromPlayed = () => {
  const { provider, mappers } = wantedOf(played(realm, 'http://a', 'http://b'), { id: 'old-id', secret: 'old' });
  return { provider: { ...provider, internalId: 'n' }, mappers };
};
const fromGoogle = () => { const { provider, mappers } = wantedOf(realm, { id: 'old-id', secret: 'old' }); return { provider: { ...provider, internalId: 'n' }, mappers }; };

test('the wanted provider is the one of the realm file with the values, and nothing else is different', () => {
  const [inFile] = realm.identityProviders;
  const { provider, mappers } = wantedOf(realm, { id: 'a', secret: 'b' });
  assert.deepEqual(provider, { ...inFile, enabled: true, config: { ...inFile.config, clientId: 'a', clientSecret: 'b' } });
  assert.deepEqual(mappers, realm.identityProviderMappers);
  assert.equal(mappers.length, 4);
  assert.doesNotMatch(JSON.stringify(provider), /\$\{/);
  assert.throws(() => wantedOf({}, { id: 'a', secret: 'b' }), /no Google/);
});

test('the kind of the provider decides whether it is changed or takes the place of the old one', () => {
  const wanted = wantedOf(realm, { id: 'a', secret: 'b' });
  const names = ({ steps, mappers }) => [steps, mappers.map((m) => m.name)];
  assert.deepEqual(names(decide(null, [], wanted)), [['end', 'make'], MAPPERS]);
  assert.deepEqual(names(decide({ providerId: 'oidc' }, wanted.mappers, wanted)), [['remove', 'end', 'make'], MAPPERS]);
  assert.deepEqual(names(decide({ providerId: 'google' }, wanted.mappers, wanted)), [['change'], []]);
  assert.deepEqual(names(decide({ providerId: 'google' }, wanted.mappers.slice(1), wanted)), [['change'], MAPPERS.slice(0, 1)]);
});

test('another kind of provider: remove, end the sessions, make, four mappers, the client, and at the end the administrator', async () => {
  const { here, changes, run } = keycloak(fromPlayed());
  await run();
  assert.deepEqual(changes(), [`DELETE ${PROVIDERS}/google`, 'POST /volan/logout-all', `POST ${PROVIDERS}`, ...Array(4).fill(`POST ${PROVIDERS}/google/mappers`), 'PUT /volan/clients/i', `PUT ${CLIENT}`, 'PUT /volan', `PUT ${APP}`, 'DELETE /master/clients/t']);
  assert.deepEqual([here.provider.providerId, here.provider.config.clientId, here.provider.config.issuer], ['google', 'new-id', undefined]);
  assert.deepEqual(here.invitations, { id: 'i', clientId: 'invitations', secret: 'secret-of-invite', enabled: true, name: 'kept' });
  assert.equal(here.temporary, false);
});

test('the same kind of provider is changed in its place, so the links of people stay', async () => {
  const { here, changes, run } = keycloak(fromGoogle());
  await run();
  assert.deepEqual(changes(), [`PUT ${PROVIDERS}/google`, 'PUT /volan/clients/i', `PUT ${CLIENT}`, 'PUT /volan', `PUT ${APP}`, 'DELETE /master/clients/t']);
  assert.deepEqual([here.provider.internalId, here.provider.config.clientId], ['n', 'new-id']);
});

test('after a break between DELETE and POST the next run makes the provider and all mappers', async () => {
  const faults = { [`POST ${PROVIDERS}`]: new Error('the line broke') };
  const { here, run } = keycloak({ ...fromPlayed(), faults });
  await assert.rejects(run(), /^Error: Making the provider did not work/);
  assert.deepEqual([here.provider, here.mappers], [null, []]);
  delete faults[`POST ${PROVIDERS}`];
  here.temporary = true; // a new one for the next run
  await run();
  assert.equal(here.provider.providerId, 'google');
  assert.deepEqual(here.mappers.map((m) => m.name), MAPPERS);
});

test('after a break between DELETE and the end of the sessions the next run ends them', async () => {
  const { here, run } = keycloak();
  await run();
  assert.equal(here.endedWithout, true);
});

test('after a break between the mappers the next run adds only the missing ones', async () => {
  const { provider, mappers } = fromGoogle();
  const { here, run } = keycloak({ provider, mappers: mappers.slice(0, 2) });
  await run();
  assert.deepEqual(here.mappers.map((m) => m.name), MAPPERS);
});

const BAD = 'secret-of-google in the text of the answer';
test('whatever call fails: the step is named, without a secret or the answer, and the administrator is deleted', async () => {
  const calls = {
    'GET /volan/clients?clientId=invitations': 'Looking for the client invitations', [`GET ${PROVIDERS}/google`]: 'Looking for the provider', [`GET ${PROVIDERS}/google/mappers`]: 'Looking for the mappers',
    [`DELETE ${PROVIDERS}/google`]: 'Removing the old provider', 'POST /volan/logout-all': 'Ending the sessions', [`POST ${PROVIDERS}`]: 'Making the provider', [`POST ${PROVIDERS}/google/mappers`]: 'Adding the mapper "first name"',
    'PUT /volan/clients/i': 'Changing the client invitations', [`PUT ${PROVIDERS}/google`]: 'Changing the provider',
  };
  for (const [call, step] of Object.entries(calls)) {
    for (const fault of [[500, BAD], [200, BAD], new Error(BAD)]) {
      const { here, run, asked } = keycloak({ ...(call.startsWith('PUT') ? fromGoogle() : fromPlayed()), faults: { [call]: fault } });
      await assert.rejects(run(), ({ message }) => message.startsWith(`${step} did not work`) && !/secret|text of/.test(message), `${call} ${fault}`);
      assert.equal(asked.at(-1), 'DELETE /master/clients/t', call);
      assert.equal(here.temporary, false, call);
    }
  }
});

const complete = ({ trips }) => [trips.role?.name, trips.client?.secret, trips.client?.enabled, trips.scope.map((r) => r.name), trips.roles.map((r) => r.name)];
const COMPLETE = ['events-reader', 'secret-of-trips', true, ['events-reader'], ['events-reader']];

test('a realm without the role and the client trips gets both as the realm file has them', async () => {
  const { here, changes, run } = keycloak({ ...fromGoogle(), trips: withoutTrips });
  const said = await run();
  assert.deepEqual(changes(), [
    `PUT ${PROVIDERS}/google`, 'PUT /volan/clients/i', 'POST /volan/roles', 'POST /volan/clients', `POST ${CLIENT}/scope-mappings/realm`, `POST ${ACCOUNT}`, `DELETE ${ACCOUNT}`, 'PUT /volan', `PUT ${APP}`, 'DELETE /master/clients/t',
  ]);
  const inFile = realm.clients.find((c) => c.clientId === 'trips');
  assert.deepEqual(here.trips.client, { ...inFile, id: 'c', enabled: true, secret: 'secret-of-trips' });
  assert.doesNotMatch(JSON.stringify(here.trips), /\$\{/); // only the import replaces these names
  assert.deepEqual(here.trips.role, { ...realm.roles.realm.find((r) => r.name === 'events-reader'), id: 'r' });
  assert.deepEqual(complete(here), COMPLETE);
  assert.equal(said.at(-2), 'The client trips is new and has its secret.');
  assert.doesNotMatch(said.join(), /secret-of|sign in again/);
});

test('the client trips that is there gets only its secret, and everything else of it stays', async () => {
  const { here, run } = keycloak(fromGoogle());
  assert.equal((await run()).at(-2), 'The client trips has its secret.');
  assert.deepEqual(here.trips, withTrips({ client: { id: 'c', clientId: 'trips', secret: 'secret-of-trips', enabled: true, name: 'kept' } }));
});

test('whatever is missing of a half made reader is made', async () => {
  const { client } = withTrips();
  for (const trips of [{ ...withoutTrips, role: READER }, { ...withoutTrips, client }, withTrips({ scope: [] }), withTrips({ roles: [] }), withTrips({ roles: [EVERYBODY] }), withTrips({ roles: [READER, EVERYBODY] })]) {
    const { here, run } = keycloak({ ...fromGoogle(), trips });
    await run();
    assert.deepEqual(complete(here), COMPLETE, JSON.stringify(trips));
  }
});

test('whatever call for a new reader fails: the step is named without a secret, the administrator is deleted, and the next run does the rest', async () => {
  const calls = {
    'GET /volan/roles/events-reader': 'Looking for the role events-reader', 'POST /volan/roles': 'Making the role events-reader',
    'GET /volan/clients?clientId=trips': 'Looking for the client trips', 'POST /volan/clients': 'Making the client trips',
    [`GET ${CLIENT}/scope-mappings/realm`]: 'Looking for what the client trips may have', [`POST ${CLIENT}/scope-mappings/realm`]: 'Allowing the client trips its role',
    [`GET ${CLIENT}/service-account-user`]: 'Looking for the service account of trips', [`GET ${ACCOUNT}`]: 'Looking for the roles of trips',
    [`POST ${ACCOUNT}`]: 'Giving trips its role', [`DELETE ${ACCOUNT}`]: 'Taking the other roles from trips', [`PUT ${CLIENT}`]: 'Changing the client trips',
  };
  const BROKEN = 'secret-of-trips in the text of the answer';
  for (const [call, step] of Object.entries(calls)) {
    for (const fault of [[500, BROKEN], [200, BROKEN], new Error(BROKEN)]) {
      const faults = { [call]: fault };
      const { here, run, asked } = keycloak({ ...fromGoogle(), trips: call.startsWith('PUT') ? withTrips() : withoutTrips, faults });
      await assert.rejects(run(), ({ message }) => message.startsWith(`${step} did not work`) && !/secret|text of/.test(message), `${call} ${fault}`);
      assert.equal(asked.at(-1), 'DELETE /master/clients/t', call);
      assert.equal(here.temporary, false, call);
      delete faults[call];
      here.temporary = true; // a new one for the next run
      await run();
      assert.deepEqual(complete(here), COMPLETE, call);
    }
  }
});

const RELEASE = 'com.volan.app:/signed-in';
const TEST = 'com.volan.app.test:/signed-in';
const LASTING = { revokeRefreshToken: true, refreshTokenMaxReuse: 0, offlineSessionIdleTimeout: 5_184_000 };

test('the app is taken from the realm file, and the test build may come back only where its address was given', () => {
  assert.deepEqual([undefined, '', TEST].map((value) => appOf(realm, value).client.redirectUris), [[RELEASE], [RELEASE], [RELEASE, TEST]]);
  assert.deepEqual([appOf(realm).roles, appOf(realm).settings], [['member'], LASTING]);
  assert.doesNotMatch(JSON.stringify(appOf(realm)), /\$\{/); // only the import replaces these names
  assert.deepEqual([valuesOf(env).testReturn, valuesOf({ ...env, ANDROID_TEST_RETURN: TEST }).testReturn], [undefined, TEST]);
  assert.throws(() => appOf({ ...realm, clients: [] }), /no client android/);
  assert.throws(() => appOf({ ...realm, scopeMappings: [] }), /no client android with a role/);
  assert.throws(() => appOf({ ...realm, revokeRefreshToken: undefined }), /no revokeRefreshToken/);
});

test('a realm without the client of the app gets it with its role, and how long it stays signed in', async () => {
  const { here, changes, run } = keycloak({ ...fromGoogle(), app: withoutApp });
  const said = await run({ testReturn: TEST });
  assert.deepEqual(changes().slice(-4), ['PUT /volan', 'POST /volan/clients', `POST ${APP}/scope-mappings/realm`, 'DELETE /master/clients/t']);
  assert.deepEqual(here.app, { client: { ...appOf(realm, TEST).client, id: 'a' }, scope: [MEMBER] });
  assert.deepEqual(here.realm, LASTING); // nothing else of the realm is named, so nothing else changes
  assert.equal(said.at(-1), 'The client android is new.');
  assert.doesNotMatch(said.join(), /sign in again/);
});

test('the client of the app that is there becomes as the realm file has it, and keeps what the file does not say', async () => {
  const { here, run } = keycloak(fromGoogle());
  assert.equal((await run()).at(-1), 'The client android is as the realm file has it.');
  const { client } = here.app;
  assert.deepEqual([client.id, client.redirectUris, client.attributes, client.protocolMappers], ['a', [RELEASE], { kept: 'yes', ...appOf(realm).client.attributes }, [{ id: 'n' }]]);
});

test('whatever call for the app fails: the step is named, the administrator is deleted, and the next run does the rest', async () => {
  const calls = {
    'GET /volan/clients?clientId=android': 'Looking for the client android', 'PUT /volan': 'Changing how long the app stays signed in', 'POST /volan/clients': 'Making the client android',
    [`GET ${APP}/scope-mappings/realm`]: 'Looking for what the client android may have', 'GET /volan/roles/member': 'Looking for the role member',
    [`POST ${APP}/scope-mappings/realm`]: 'Allowing the client android its role', [`PUT ${APP}`]: 'Changing the client android',
  };
  for (const [call, step] of Object.entries(calls)) {
    for (const fault of [[500, BAD], [200, BAD], new Error(BAD)]) {
      const faults = { [call]: fault };
      const { here, run, asked } = keycloak({ ...fromGoogle(), app: call === `PUT ${APP}` ? withApp() : withoutApp, faults });
      await assert.rejects(run(), ({ message }) => message.startsWith(`${step} did not work`) && !/secret|text of/.test(message), `${call} ${fault}`);
      assert.equal(asked.at(-1), 'DELETE /master/clients/t', call);
      delete faults[call];
      here.temporary = true; // a new one for the next run
      await run();
      assert.deepEqual([here.app.client.redirectUris, here.app.scope, here.realm], [[RELEASE], [MEMBER], LASTING], call);
    }
  }
});

test('a realm file without the role or the client of a reader is reported before anything changes', async () => {
  assert.throws(() => readerOf({ ...realm, clients: [] }, 'trips', 'x'), /no client trips/);
  assert.throws(() => readerOf({ ...realm, roles: {} }, 'trips', 'x'), /no role events-reader/);
  const { run, changes } = keycloak(fromGoogle());
  await assert.rejects(run({ readers: { other: 'x' } }), /no client other/);
  assert.deepEqual(changes(), ['DELETE /master/clients/t']);
});

test('a realm without the client is not touched', async () => {
  const { run, changes } = keycloak({ ...fromPlayed(), faults: { 'GET /volan/clients?clientId=invitations': [200, []] } });
  await assert.rejects(run(), /no client invitations/);
  assert.deepEqual(changes(), ['DELETE /master/clients/t']);
});

test('an administrator that could not be deleted is said, also when everything else worked', async () => {
  for (const faults of [{ 'DELETE /master/clients/t': [500, BAD] }, { 'GET /master/clients?clientId=temporary': [200, []] }]) {
    await assert.rejects(keycloak({ ...fromGoogle(), faults }).run(), ({ message }) => /^Deleting the temporary administrator did not work.*may still be there/.test(message) && !message.includes('secret'));
  }
  const { run, asked } = keycloak({ faults: { token: [401, BAD] } });
  await assert.rejects(run(), ({ message }) => /^Signing in as the temporary administrator did not work: the sign-in answered 401\. The temporary/.test(message));
  assert.deepEqual(asked, []);
});

test('a token that is about to end is renewed', async () => {
  let time = 0;
  const { here, run } = keycloak(fromPlayed());
  await run({ now: () => (time += 10_000) });
  assert.ok(here.tokens > 1);
  const quick = keycloak(fromPlayed());
  await quick.run({ now: () => 0 });
  assert.equal(quick.here.tokens, 1);
});

test('a missing value is named', () => {
  for (const name of Object.keys(env)) for (const value of [undefined, '']) assert.throws(() => valuesOf({ ...env, [name]: value }), ({ message }) => message.endsWith(`: ${name}`));
});

/** The command as somebody starts it, against a server that answers everything with `status`, or as `reply` says. */
async function command(changes, { args = [], reply = () => [500, BAD] } = {}) {
  const asked = [];
  const server = createServer((request, answer) => {
    request.resume();
    asked.push(`${request.method} ${request.url}`);
    const [status, text] = reply(`${request.method} ${request.url}`);
    answer.writeHead(status).end(text);
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  try {
    const own = { ...process.env, ...env, SIGN_IN_ADDRESS: `http://127.0.0.1:${server.address().port}`, ...changes };
    const child = spawn(process.execPath, [fileURLToPath(new URL('values.mjs', import.meta.url)), ...args], { env: own });
    let text = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (part) => { text += part; });
    const status = await new Promise((done) => { child.on('close', done); });
    return { status, text, asked };
  } finally { server.closeAllConnections(); server.close(); }
}

test('only one of the two values of Google, or no secret of trips: the command refuses before the first call', async () => {
  for (const name of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'TRIPS_CLIENT_SECRET']) {
    const { status, text, asked } = await command({ [name]: '' });
    assert.equal(status, 1);
    assert.match(text, new RegExp(`Nothing was changed.*: ${name}\n$`));
    assert.doesNotMatch(text, /secret-of|new-id/);
    assert.deepEqual(asked, []);
  }
});

test('a value as an argument is refused and not repeated', async () => {
  const { status, text, asked } = await command({}, { args: ['secret-argument'] });
  assert.deepEqual([status, asked], [1, []]);
  assert.doesNotMatch(text, /secret-argument/);
});

test('when a call fails the command ends with 1, names the step, prints nothing secret, and deletes the administrator', async () => {
  const { status, text, asked } = await command({}, {
    reply: (call) => {
      if (call.endsWith('/token')) return [200, '{"access_token":"secret-token","expires_in":60}'];
      if (call.includes('/master/clients?')) return [200, '[{"id":"t","clientId":"temporary"}]'];
      return call.startsWith('DELETE') ? [204] : [500, BAD];
    },
  });
  assert.equal(status, 1);
  assert.equal(text, 'Looking for the client invitations did not work: the sign-in answered 500\n');
  assert.equal(asked.at(-1), 'DELETE /admin/realms/master/clients/t');
});
