// Gives a Keycloak that has its realm already other values for Google and for the client `invitations`. Nobody is lost.
// Usage: node tools/sign-in/values.mjs       Everything comes from the environment, because arguments are seen by others:
//   SIGN_IN_ADDRESS                          where Keycloak is
//   ADMIN_CLIENT_ID, ADMIN_CLIENT_SECRET     a temporary administrator, made with `kc.sh bootstrap-admin service`
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET   the values of Google
//   INVITE_CLIENT_SECRET                     the secret of the client `invitations`
// At the end, also after an error, it deletes the temporary administrator. When a value is missing it asks Keycloak nothing,
// so the administrator is still there for the next try.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const NAMES = ['SIGN_IN_ADDRESS', 'ADMIN_CLIENT_ID', 'ADMIN_CLIENT_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'INVITE_CLIENT_SECRET'];
const ALIAS = 'google';

/** The values, all of them or none: half of them would switch the sign-in off. An empty value is missing, as in start.sh. */
export function valuesOf(env) {
  const missing = NAMES.filter((name) => !env[name]);
  if (missing.length) throw new Error(`Nothing was changed. Missing in the environment: ${missing.join(', ')}`);
  return {
    at: env.SIGN_IN_ADDRESS.replace(/\/$/, ''),
    admin: { id: env.ADMIN_CLIENT_ID, secret: env.ADMIN_CLIENT_SECRET },
    google: { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET },
    invite: env.INVITE_CLIENT_SECRET,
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
 * Its errors name the step, never a secret or the text of an answer, which can contain one.
 */
export async function giveValues({ at, admin, google, invite, realm, ask = fetch, now = Date.now }) {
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

  async function change() {
    const wanted = wantedOf(realm, google);
    // Everything is read before the first change, so that a wrong address or realm changes nothing.
    const client = await clientIn('Looking for the client invitations', inRealm, 'invitations');
    if (!client) throw new Error('The realm has no client invitations');
    const present = await manage('Looking for the provider', `${providers}/${ALIAS}`, { also: 404 });
    const there = present ? await manage('Looking for the mappers', `${providers}/${ALIAS}/mappers`) : [];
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
    return [
      steps.includes('end') ? 'Google has a new provider with its values. Whoever was signed in has to sign in again.' : 'Google has its values.',
      'The client invitations has its secret.',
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
