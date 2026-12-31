// Plays the sign-in (OpenID Connect, code with PKCE) for a browser on this computer. There are no passwords: whoever opens
// it chooses a person. So it sends nobody anywhere but to this computer and to the app of Volan.
// As Keycloak does, it gives a refresh token with every code, also without offline_access. A refresh token works once. They
// are kept in memory, so a restart ends every session.
// It can also play Google for Keycloak (gitops/tools/sign-in/try.mjs): only the ID token has the made-up address.
// The devtools start the same file in the local cluster, with the key of the cluster.
//   KEY file with the private key, PORT, ADDRESS as the browser sees it, ISSUER and AUDIENCE as the services expect them
import { createHash, createPrivateKey, createPublicKey, randomUUID, sign, verify } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

/** Whoever is here is invited, so everybody is a member. */
export const PEOPLE = {
  anna: { name: 'Anna Schmidt', email: 'anna@example.com', confirmed: true },
  ben: { name: "Ben O'Neill", email: 'ben@example.com', confirmed: true },
  sam: { name: 'Sam Support', email: 'sam@example.com', confirmed: true },
  eva: { name: 'Eva Unconfirmed', email: 'eva@example.com', confirmed: false },
};
const HOUR = 3600;
const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The app, its test version and the one on the emulator, letter by letter: any app can claim an address that only looks similar. */
const APPS = ['com.volan.app:/signed-in', 'com.volan.app.test:/signed-in', 'com.volan.app.shrunk:/signed-in'];

/** Only pages of this computer and the app get a code. */
export function isHere(address) {
  if (APPS.includes(address)) return true;
  try {
    const { protocol, hostname } = new URL(address);
    return protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(hostname);
  } catch { return false; }
}

export function login({ key, address, issuer = address, audience = 'volan', now = () => Math.floor(Date.now() / 1000) }) {
  const secret = createPrivateKey(key);
  const open = createPublicKey(secret);
  const asks = new Map(); // what an app asked for, while somebody chooses a person
  const codes = new Map();
  const sessions = new Map(); // every refresh token ever given, also the used ones, leads to its session
  const jwks = { keys: [{ ...open.export({ format: 'jwk' }), kid: 'local', use: 'sig', alg: 'RS256' }] };
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = (claims) => {
    const text = `${part({ alg: 'RS256', typ: 'JWT', kid: 'local' })}.${part({ iss: issuer, iat: now(), exp: now() + HOUR, ...claims })}`;
    return `${text}.${sign('RSA-SHA256', Buffer.from(text), secret).toString('base64url')}`;
  };
  /** What an ID token of this sign-in says, also when its hour is over; nothing for any other text. */
  const claimsOf = (idToken) => {
    const [head, claims, signature = ''] = idToken.split('.');
    return verify('RSA-SHA256', Buffer.from(`${head}.${claims}`), open, Buffer.from(signature, 'base64url')) ? JSON.parse(Buffer.from(claims, 'base64url')) : {};
  };
  const metadata = {
    issuer, authorization_endpoint: `${address}/authorize`, token_endpoint: `${address}/token`, end_session_endpoint: `${address}/sign-out`,
    revocation_endpoint: `${address}/revoke`,
    jwks_uri: `${address}/keys`, response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'],
    scopes_supported: ['openid', 'profile', 'offline_access'], code_challenge_methods_supported: ['S256'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'],
  };

  const page = (answer, status, title, body, headers = {}) => answer.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'", ...headers })
    .end(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>${title}</title><h1>${title}</h1>${body}</html>`);
  const json = (answer, status, value) => answer.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }).end(JSON.stringify(value));
  const send = (answer, to, headers = {}) => answer.writeHead(302, { location: to, ...headers }).end();

  const personOf = (request) => /(?:^|; )person=(\w+)/.exec(request.headers.cookie ?? '')?.[1];

  function authorize(request, answer, url) {
    const asked = url.searchParams.get('asked');
    const ask = asked ? asks.get(asked) : Object.fromEntries(url.searchParams);
    if (!ask) return page(answer, 400, 'Please start again', '<p>This sign-in is not known any more. Go back to Volan and sign in again.</p>');
    if (!isHere(ask.redirect_uri)) return page(answer, 400, 'Not from here', '<p>This sign-in is only for pages on this computer and the app.</p>');
    if (ask.response_type !== 'code' || ask.code_challenge_method !== 'S256' || !ask.code_challenge) return page(answer, 400, 'Not safe', '<p>A code with PKCE (S256) is needed.</p>');
    const person = url.searchParams.get('person') ?? personOf(request);
    if (!Object.hasOwn(PEOPLE, person ?? '')) {
      // The page has only a number for the request, never its text: so nothing from an address gets into the HTML
      const number = randomUUID();
      asks.set(number, ask);
      const links = Object.entries(PEOPLE).map(([id, { name }]) => `<li><a href="${escape(`/authorize?${new URLSearchParams({ asked: number, person: id })}`)}">${escape(name)}</a></li>`);
      return page(answer, 200, 'Who are you?', `<p>The sign-in of this computer has no passwords.</p><ul>${links.join('')}</ul>`);
    }
    const code = randomUUID();
    codes.set(code, { ...ask, person, until: now() + 60 });
    const back = new URL(ask.redirect_uri);
    back.searchParams.set('code', code);
    if (ask.state) back.searchParams.set('state', ask.state);
    return send(answer, back.href, { 'set-cookie': `person=${person}; HttpOnly; SameSite=Lax; Path=/` });
  }

  /** Hands the fields of a form to the work. */
  async function withForm(request, answer, work) {
    let body = '';
    for await (const chunk of request) if ((body += chunk).length > 10_000) return json(answer, 413, { error: 'invalid_request' });
    return work(Object.fromEntries(new URLSearchParams(body)), answer);
  }

  const exchange = (ask, answer) => (ask.grant_type === 'refresh_token' ? refresh(ask, answer) : redeem(ask, answer));

  function redeem({ code, code_verifier: verifier = '', redirect_uri: back }, answer) {
    const known = codes.get(code);
    codes.delete(code); // works once
    if (!known || known.until < now() || known.redirect_uri !== back || createHash('sha256').update(verifier).digest('base64url') !== known.code_challenge) return json(answer, 400, { error: 'invalid_grant' });
    const { person, client_id: client, scope, nonce } = known;
    return give(answer, { person, client, scope, id: randomUUID() }, nonce);
  }

  function refresh({ refresh_token: used, client_id: client }, answer) {
    const session = sessions.get(used);
    if (!session || session.client !== client) return json(answer, 400, { error: 'invalid_grant' });
    if (session.newest !== used) session.ended = true; // two have the same token, and one of them may have stolen it
    return session.ended ? json(answer, 400, { error: 'invalid_grant' }) : give(answer, session);
  }

  /** The tokens of a session. The refresh token takes the place of the one before. */
  function give(answer, session, nonce) {
    const { person, client, scope, id } = session;
    const { name, email, confirmed } = PEOPLE[person];
    session.newest = randomUUID();
    sessions.set(session.newest, session);
    return json(answer, 200, {
      token_type: 'Bearer', expires_in: HOUR, scope,
      access_token: token({ jti: randomUUID(), sub: person, preferred_username: person, name, aud: audience, realm_access: { roles: ['member'] } }),
      id_token: token({ sub: person, name, given_name: name.split(' ')[0], family_name: name.split(' ')[1], email, email_verified: confirmed, aud: client, ...(nonce ? { nonce } : {}), sid: id }),
      refresh_token: session.newest,
    });
  }

  /** Ends the session of a refresh token, also of a used one. As Keycloak does, it answers 200 for a token that it does not know (any more). */
  function revoke({ token: given, client_id: client }, answer) {
    const session = sessions.get(given);
    if (session && session.client !== client) return json(answer, 400, { error: 'invalid_request' });
    if (!session || session.ended) return json(answer, 200, { error: 'invalid_token' });
    session.ended = true;
    return answer.writeHead(200, { 'access-control-allow-origin': '*', 'cache-control': 'no-store' }).end();
  }

  /** Ends the session that the ID token names. Without an ID token, all of the person this browser remembers. */
  function signOut(request, answer, url) {
    const { id_token_hint: hint, post_logout_redirect_uri: to, state } = Object.fromEntries(url.searchParams);
    const sid = hint && claimsOf(hint).sid;
    const person = personOf(request);
    for (const session of sessions.values()) if (hint ? session.id === sid : session.person === person) session.ended = true;
    const forget = { 'set-cookie': 'person=; Max-Age=0; Path=/' };
    if (!isHere(to)) return page(answer, 200, 'Signed out', '', forget);
    const back = new URL(to);
    if (state) back.searchParams.set('state', state);
    return send(answer, back.href, forget);
  }

  return createServer(async (request, answer) => {
    try {
      const url = new URL(request.url, address);
      if (request.method === 'OPTIONS') return answer.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }).end();
      switch (`${request.method} ${url.pathname}`) {
        case 'GET /.well-known/openid-configuration': return json(answer, 200, metadata);
        case 'GET /keys': return json(answer, 200, jwks);
        case 'GET /authorize': return authorize(request, answer, url);
        case 'POST /token': return await withForm(request, answer, exchange);
        case 'POST /revoke': return await withForm(request, answer, revoke);
        case 'GET /sign-out': return signOut(request, answer, url);
        default: return json(answer, 404, { error: 'not_found' });
      }
    } catch (error) {
      console.error(error);
      return answer.headersSent ? answer.end() : json(answer, 500, { error: 'server_error' });
    }
  });
}

// In the cluster this file is a link, and import.meta.url names what it leads to
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const { KEY, PORT, ADDRESS, ISSUER, AUDIENCE } = process.env;
  login({ key: readFileSync(KEY), address: ADDRESS, issuer: ISSUER, audience: AUDIENCE }).listen(Number(PORT), () => console.log(`Sign-in for this computer: ${ADDRESS}`));
}
