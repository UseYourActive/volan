// Says who may come into Volan. Only somebody who was invited gets in with Google.
// Usage: node tools/sign-in/invite.mjs add <address>       the person may sign in; a second time changes nothing
//        node tools/sign-in/invite.mjs remove <address>    blocks the person and ends their sessions, also in the app; their cars stay
//        node tools/sign-in/invite.mjs list                who is invited
// It asks the Keycloak of the local cluster. Another one: SIGN_IN_ADDRESS, and its secret in INVITE_CLIENT_SECRET.
// Only `list` prints addresses. Everything else says what happened without the address, because output is kept in logs.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const USAGE = 'Usage: node tools/sign-in/invite.mjs add <address> | remove <address> | list';
const PAGE = 100;

/** One spelling for one person. The message does not repeat what was typed. */
export function addressOf(text) {
  const address = text.trim().toLowerCase();
  if (address.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])$/.test(address)) throw new Error('This is not an address like name@example.com');
  return address;
}

export function argumentsOf([command, ...rest]) {
  if (command === 'list' && !rest.length) return { command };
  if (['add', 'remove'].includes(command) && rest.length === 1) return { command, address: addressOf(rest[0]) };
  throw new Error(USAGE);
}

/** The people of the realm `volan` at this Keycloak. The name of a person there is the invited address and never changes. */
export function invitations({ at, secret, ask = fetch }) {
  let token;
  async function send(path, { method = 'GET', body, headers } = {}) {
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(), 15_000); // not AbortSignal.timeout: its timer lets Node end in the middle
    try {
      const response = await ask(`${at}${path}`, { method, body, headers, redirect: 'error', signal: patience.signal });
      return { status: response.status, text: await response.text() };
    } catch { throw new Error(`The sign-in at ${at} does not answer`); } finally { clearTimeout(timer); }
  }
  async function manage(what, path, { method, body, also } = {}) {
    if (!token) {
      const answer = await send('/realms/volan/protocol/openid-connect/token', {
        method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: 'invitations', client_secret: secret }),
      });
      if (answer.status !== 200) throw new Error(`The sign-in does not let this command in (${answer.status}). Is it the right secret?`);
      token = JSON.parse(answer.text).access_token;
    }
    const { status, text } = await send(`/admin/realms/volan/users${path}`, {
      method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body),
    });
    // Not the text of the answer: it can contain the address
    if (status >= 300 && status !== also) throw new Error(`${what} did not work: the sign-in answered ${status}`);
    return text && status < 300 ? JSON.parse(text) : null;
  }
  async function find(address) {
    // By address too, should somebody have changed one of the two by hand
    for (const by of ['username', 'email']) {
      const [person] = await manage('Looking for the person', `?${new URLSearchParams({ [by]: address, exact: 'true' })}`);
      if (person) return person;
    }
    return null;
  }
  const change = (person, enabled) => manage('Changing the person', `/${person.id}`, { method: 'PUT', body: { ...person, enabled } });

  return {
    async add(address) {
      let person = await find(address);
      const before = person?.enabled;
      if (!person) {
        // 409: somebody else has just invited the same person
        await manage('Inviting', '', { method: 'POST', body: { username: address, email: address, enabled: true }, also: 409 });
        person = await find(address);
        if (!person) throw new Error('Inviting did not work: the person is not there');
      }
      const role = (await manage('Looking for the role', `/${person.id}/role-mappings/realm/available`)).find((r) => r.name === 'member');
      if (role) await manage('Giving the role', `/${person.id}/role-mappings/realm`, { method: 'POST', body: [role] });
      if (!person.enabled) await change(person, true);
      if (before === undefined) return 'Invited.';
      return before ? 'Was invited already.' : 'Invited again.';
    },
    async remove(address) {
      const person = await find(address);
      if (!person) throw new Error('Nobody with this address was invited');
      await change(person, false); // first, so that no new session begins in between
      await manage('Ending the sessions', `/${person.id}/logout`, { method: 'POST' }); // also the lasting ones of the app
      // Never signed in: nothing belongs to this person, and Keycloak would write the address into its log at each try.
      if (!(await manage('Looking for the sign-ins', `/${person.id}/federated-identity`)).length) await manage('Removing the person', `/${person.id}`, { method: 'DELETE' });
      return 'The invitation is taken back and the sessions are ended. A page that is open can go on for up to 10 minutes.';
    },
    async list() {
      const people = [];
      for (let first = 0; ; first += PAGE) {
        const page = await manage('Listing', `?${new URLSearchParams({ first, max: PAGE })}`);
        people.push(...page);
        if (page.length < PAGE) break;
      }
      return people.filter((p) => p.enabled).map((p) => p.username).sort();
    },
  };
}

function settings() {
  const { SIGN_IN_ADDRESS, INVITE_CLIENT_SECRET } = process.env;
  if (SIGN_IN_ADDRESS && !INVITE_CLIENT_SECRET) throw new Error('INVITE_CLIENT_SECRET is missing: the secret of the local cluster goes to no other address');
  const local = readFileSync(new URL('../../sign-in/overlays/local/addresses.env', import.meta.url), 'utf8');
  const at = (SIGN_IN_ADDRESS || /^KC_HOSTNAME=(\S+)$/m.exec(local)[1]).replace(/\/$/, '');
  if (INVITE_CLIENT_SECRET) return { at, secret: INVITE_CLIENT_SECRET };
  try {
    const value = execFileSync('kubectl', ['--context', 'k3d-volan', '--namespace', 'volan-local', 'get', 'secret', 'sign-in-invitations', '--output', 'jsonpath={.data.client-secret}'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    if (value) return { at, secret: Buffer.from(value, 'base64').toString('utf8') };
  } catch { /* said below */ }
  throw new Error('The secret sign-in-invitations is not in the local cluster. Does Volan run there with the real sign-in?');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { command, address } = argumentsOf(process.argv.slice(2));
    const answer = await invitations(settings())[command](address);
    console.log(Array.isArray(answer) ? answer.join('\n') || 'Nobody is invited.' : answer);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
