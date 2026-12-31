// Gives a Keycloak that has its realm already other values for Google, for the client `invitations` and for the services that
// read events. A role or client of these services that is missing is made, as the realm file has it. Nobody is lost.
// The client of the app, `android`, and how long it stays signed in, become as the realm file has them.
// Usage: node tools/sign-in/values.mjs       Everything comes from the environment, because arguments are seen by others:
//   SIGN_IN_ADDRESS                          where Keycloak is
//   ADMIN_CLIENT_ID, ADMIN_CLIENT_SECRET     a temporary administrator, made with `kc.sh bootstrap-admin service`
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET   the values of Google
//   INVITE_CLIENT_SECRET                     the secret of the client `invitations`
//   TRIPS_CLIENT_SECRET                      the secret of the client `trips`, which reads events
//   ANDROID_TEST_RETURN                      only for the environment `local`: where the test build of the app comes back to
// At the end, also after an error, it deletes the temporary administrator. When a value is missing it asks Keycloak nothing,
// so the administrator is still there for the next try.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const NAMES = ['SIGN_IN_ADDRESS', 'ADMIN_CLIENT_ID', 'ADMIN_CLIENT_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'INVITE_CLIENT_SECRET', 'TRIPS_CLIENT_SECRET'];
const ALIAS = 'google';
const READER = 'events-reader';
const APP = 'android';
/** What the realm has for all its clients and the app needs. Keycloak cannot say the first two for one client alone. */
const LASTING = ['revokeRefreshToken', 'refreshTokenMaxReuse', 'offlineSessionIdleTimeout'];

/** The values, all of them or none: half of them would switch the sign-in off. An empty value is missing, as in start.sh. */
export function valuesOf(env) {
  const missing = NAMES.filter((name) => !env[name]);
  if (missing.length) throw new Error(`Nothing was changed. Missing in the environment: ${missing.join(', ')}`);
  return {
    at: env.SIGN_IN_ADDRESS.replace(/\/$/, ''),
    admin: { id: env.ADMIN_CLIENT_ID, secret: env.ADMIN_CLIENT_SECRET },
    google: { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET },
    invite: env.INVITE_CLIENT_SECRET,
    readers: { trips: env.TRIPS_CLIENT_SECRET },
    testReturn: env.ANDROID_TEST_RETURN,
  };
}

/** The provider and its mappers as the realm file has them, with the values instead of their names. */
export function wantedOf(realm, google) {
  const provider = realm.identityProviders?.find((p) => p.alias === ALIAS);
  if (!provider) throw new Error('The realm file has no Google');
  const values = { '${GOOGLE_CLIENT_ID}': google.id, '${GOOGLE_CLIENT_SECRET}': google.secret };
  const config = Object.fromEntries(Object.entries(provider.config).map(([name, value]) => [name, Object.hasOwn(values, value) ? values[value] : value]));
  return { provider: { ...provider, enabled: true, config }, mappers: (realm.identityProviderMappers ?? []).filter((m) => m.identityProviderAlias === ALIAS) };
}

/** A client that reads events and its role as the realm file has them, with the secret instead of its name. */
export function readerOf(realm, clientId, secret) {
  const role = realm.roles?.realm?.find((r) => r.name === READER);
  const client = realm.clients?.find((c) => c.clientId === clientId);
  if (!role || !client) throw new Error(`The realm file has no ${role ? `client ${clientId}` : `role ${READER}`}`);
  return { role, client: { ...client, enabled: true, secret } };
}

/**
 * The client of the app, its roles and the settings of the realm it needs, as the realm file has them.
 * @param {string} [testReturn] where the test build comes back to; without it only the release may sign in, as after an import
 */
export function appOf(realm, testReturn) {
  const client = realm.clients?.find((c) => c.clientId === APP);
  const roles = realm.scopeMappings?.find((m) => m.client === APP)?.roles;
  if (!client || !roles?.length) throw new Error(`The realm file has no client ${APP} with a role`);
  const missing = LASTING.filter((name) => realm[name] === undefined);
  if (missing.length) throw new Error(`The realm file has no ${missing.join(', ')}`);
  // As Keycloak reads it at the import: a name and, behind the first colon, what counts without a value
  const redirectUris = client.redirectUris.map((address) => address.replace(/^\$\{ANDROID_TEST_RETURN:(.*)\}$/, (_, otherwise) => testReturn || otherwise));
  return { client: { ...client, redirectUris: [...new Set(redirectUris)] }, roles, settings: Object.fromEntries(LASTING.map((name) => [name, realm[name]])) };
}

/**
 * What has to happen with the provider that is there (or null) and its mappers. Keycloak never changes the kind of a
 * provider, so another kind takes its place; that removes its mappers and the links of the people too. A session remembers
 * only the name of its provider and would live on under the new one, so all sessions end while there is none.
 */
export function decide(present, mappers, wanted) {
  if (!present) return { steps: ['end', 'make'], mappers: wanted.mappers };
  if (present.providerId !== wanted.provider.providerId) return { steps: ['remove', 'end', 'make'], mappers: wanted.mappers };
  return { steps: ['change'], mappers: wanted.mappers.filter((m) => !mappers.some((there) => there.name === m.name)) };
}

/**
 * Brings the values into the realm and says what it did. `realm` is the realm file, or what `played` of try.mjs makes of it.
 * `readers` has the secret of each client that reads events, by its name; `testReturn` is for `appOf`.
 * Its errors name the step, never a secret or the text of an answer, which can contain one.
 */
export async function giveValues({ at, admin, google, invite, readers, testReturn, realm, ask = fetch, now = Date.now }) {
  const inRealm = `/${realm.realm}`;
  const providers = `${inRealm}/identity-provider/instances`;
  let token;
  let renewAt;

  async function send(what, path, options) {
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(), 15_000); // not AbortSignal.timeout: its timer lets Node end in the middle
    try {
      const response = await ask(`${at}${path}`, { ...options, redirect: 'error', signal: patience.signal });
      return { status: response.status, text: await response.text() };
    } catch { throw new Error(`${what} did not work: the sign-in does not answer`); } finally { clearTimeout(timer); }
  }
  const read = (what, text) => {
    try { return JSON.parse(text); } catch { throw new Error(`${what} did not work: the answer cannot be read`); } // the message of JSON.parse repeats the text
  };
  async function signIn() {
    const what = 'Signing in as the temporary administrator';
    const { status, text } = await send(what, '/realms/master/protocol/openid-connect/token', {
      method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: admin.id, client_secret: admin.secret }),
    });
    if (status !== 200) throw new Error(`${what} did not work: the sign-in answered ${status}`);
    const { access_token: got, expires_in: seconds } = read(what, text);
    token = got;
    renewAt = now() + (seconds * 1000) / 2; // it ends after a minute, and an answer may take 15 s
  }
  async function manage(what, path, { method = 'GET', body, also } = {}) {
    if (!token || now() >= renewAt) await signIn();
    const { status, text } = await send(what, `/admin/realms${path}`, {
      method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body),
    });
    if (status === also) return null;
    if (status >= 300) throw new Error(`${what} did not work: the sign-in answered ${status}`);
    return text ? read(what, text) : null;
  }
  const clientIn = async (what, where, clientId) => (await manage(what, `${where}/clients?${new URLSearchParams({ clientId })}`))?.find((c) => c.clientId === clientId);

  /** Looks for a reader, and gives back the work that makes it complete. A run can break off anywhere, so each part is asked for by itself. */
  async function reader(clientId, secret) {
    const wanted = readerOf(realm, clientId, secret);
    const role = () => manage(`Looking for the role ${READER}`, `${inRealm}/roles/${READER}`, { also: 404 });
    const find = () => clientIn(`Looking for the client ${clientId}`, inRealm, clientId);
    const before = await find();
    return async () => {
      let given = await role();
      if (!given) {
        await manage(`Making the role ${READER}`, `${inRealm}/roles`, { method: 'POST', body: wanted.role });
        given = await role();
      }
      if (before) await manage(`Changing the client ${clientId}`, `${inRealm}/clients/${before.id}`, { method: 'PUT', body: { ...before, secret, enabled: true } });
      else await manage(`Making the client ${clientId}`, `${inRealm}/clients`, { method: 'POST', body: wanted.client });
      const client = before ?? await find();
      if (!given || !client) throw new Error(`Making the client ${clientId} did not work: it or its role is not there`);

      const scope = `${inRealm}/clients/${client.id}/scope-mappings/realm`;
      const allowed = await manage(`Looking for what the client ${clientId} may have`, scope);
      if (!allowed?.some((r) => r.name === READER)) await manage(`Allowing the client ${clientId} its role`, scope, { method: 'POST', body: [given] });
      const account = await manage(`Looking for the service account of ${clientId}`, `${inRealm}/clients/${client.id}/service-account-user`);
      const roles = `${inRealm}/users/${account?.id}/role-mappings/realm`;
      const has = await manage(`Looking for the roles of ${clientId}`, roles) ?? [];
      if (!has.some((r) => r.name === READER)) await manage(`Giving ${clientId} its role`, roles, { method: 'POST', body: [given] });
      // Made here and not from the file, it also gets the role that everybody gets
      const more = has.filter((r) => r.name !== READER);
      if (more.length) await manage(`Taking the other roles from ${clientId}`, roles, { method: 'DELETE', body: more });
      return `The client ${clientId} ${before ? 'has its secret' : 'is new and has its secret'}.`;
    };
  }

  /** As `reader`, for the client of the app. It has no secret; whoever is signed in there stays signed in. */
  async function app() {
    const { client: wanted, roles, settings } = appOf(realm, testReturn);
    const find = () => clientIn(`Looking for the client ${APP}`, inRealm, APP);
    const before = await find();
    return async () => {
      await manage('Changing how long the app stays signed in', inRealm, { method: 'PUT', body: settings }); // what is not named stays
      // Its mappers have numbers of their own, and its scopes are not changed this way: both stay as they were made
      const { protocolMappers, defaultClientScopes, optionalClientScopes, ...own } = wanted;
      if (before) await manage(`Changing the client ${APP}`, `${inRealm}/clients/${before.id}`, { method: 'PUT', body: { ...before, ...own, attributes: { ...before.attributes, ...own.attributes } } });
      else await manage(`Making the client ${APP}`, `${inRealm}/clients`, { method: 'POST', body: wanted });
      const client = before ?? await find();
      if (!client) throw new Error(`Making the client ${APP} did not work: it is not there`);

      const scope = `${inRealm}/clients/${client.id}/scope-mappings/realm`;
      const allowed = await manage(`Looking for what the client ${APP} may have`, scope) ?? [];
      for (const name of roles.filter((role) => !allowed.some((r) => r.name === role))) {
        const role = await manage(`Looking for the role ${name}`, `${inRealm}/roles/${name}`);
        await manage(`Allowing the client ${APP} its role`, scope, { method: 'POST', body: [role] });
      }
      return `The client ${APP} ${before ? 'is as the realm file has it' : 'is new'}.`;
    };
  }

  async function change() {
    const wanted = wantedOf(realm, google);
    // Everything is read before the first change, so that a wrong address or realm changes nothing.
    const client = await clientIn('Looking for the client invitations', inRealm, 'invitations');
    if (!client) throw new Error('The realm has no client invitations');
    const present = await manage('Looking for the provider', `${providers}/${ALIAS}`, { also: 404 });
    const there = present ? await manage('Looking for the mappers', `${providers}/${ALIAS}/mappers`) : [];
    const complete = [];
    for (const [clientId, secret] of Object.entries(readers)) complete.push(await reader(clientId, secret));
    complete.push(await app());
    const { steps, mappers } = decide(present, there, wanted);

    const work = {
      remove: () => manage('Removing the old provider', `${providers}/${ALIAS}`, { method: 'DELETE' }),
      end: () => manage('Ending the sessions', `${inRealm}/logout-all`, { method: 'POST' }),
      make: () => manage('Making the provider', providers, { method: 'POST', body: wanted.provider }),
      change: () => manage('Changing the provider', `${providers}/${ALIAS}`, { method: 'PUT', body: { ...present, ...wanted.provider } }),
    };
    for (const step of steps) await work[step]();
    for (const mapper of mappers) await manage(`Adding the mapper "${mapper.name}"`, `${providers}/${ALIAS}/mappers`, { method: 'POST', body: mapper });
    await manage('Changing the client invitations', `${inRealm}/clients/${client.id}`, { method: 'PUT', body: { ...client, secret: invite, enabled: true } });
    const ready = [];
    for (const work of complete) ready.push(await work());
    return [
      steps.includes('end') ? 'Google has a new provider with its values. Whoever was signed in has to sign in again.' : 'Google has its values.',
      'The client invitations has its secret.',
      ...ready,
    ];
  }
  async function leave() {
    const what = 'Deleting the temporary administrator';
    const own = await clientIn(what, '/master', admin.id);
    if (!own) throw new Error(`${what} did not work: it is not there`);
    await manage(what, `/master/clients/${own.id}`, { method: 'DELETE' });
  }

  const errors = [];
  let said;
  try { said = await change(); } catch (error) { errors.push(error.message); }
  try { await leave(); } catch (error) {
    if (!errors.includes(error.message)) errors.push(error.message); // the same when it was never let in
    errors.push('The temporary administrator may still be there. Run this again with the same values');
  }
  if (errors.length) throw new Error(errors.join('. '));
  return said;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length > 2) throw new Error('It takes no arguments: every value comes from the environment. The first lines of this file name them');
    const values = valuesOf(process.env);
    const realm = JSON.parse(readFileSync(new URL('../../sign-in/base/realm-volan.json', import.meta.url), 'utf8'));
    console.log((await giveValues({ ...values, realm })).join('\n'));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
