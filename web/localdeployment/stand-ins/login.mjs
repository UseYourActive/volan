// Plays the sign-in (OpenID Connect, code with PKCE) for a browser on this computer. There are no passwords: whoever opens
// it chooses a person. So it sends nobody anywhere but to this computer.
// It can also play Google for Keycloak (gitops/tools/sign-in/try.mjs): only the ID token has the made-up address.
// The devtools start the same file in the local cluster, with the key of the cluster.
//   KEY file with the private key, PORT, ADDRESS as the browser sees it, ISSUER and AUDIENCE as the services expect them
import { createHash, createPrivateKey, createPublicKey, randomUUID, sign } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

/** Whoever is here is invited, so everybody is a member; the other role is for the example. */
export const PEOPLE = {
  anna: { name: 'Anna Schmidt', role: 'customer', email: 'anna@example.com', confirmed: true },
  ben: { name: "Ben O'Neill", role: 'customer', email: 'ben@example.com', confirmed: true },
  sam: { name: 'Sam Support', role: 'support', email: 'sam@example.com', confirmed: true },
  eva: { name: 'Eva Unconfirmed', role: 'customer', email: 'eva@example.com', confirmed: false },
};
const HOUR = 3600;
const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Only pages of this computer get a code. */
export function isHere(address) {
  try {
    const { protocol, hostname } = new URL(address);
    return protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(hostname);
  } catch { return false; }
}

export function login({ key, address, issuer = address, audience = 'volan', now = () => Math.floor(Date.now() / 1000) }) {
  const secret = createPrivateKey(key);
  const codes = new Map();
  const jwks = { keys: [{ ...createPublicKey(secret).export({ format: 'jwk' }), kid: 'local', use: 'sig', alg: 'RS256' }] };
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = (claims) => {
    const text = `${part({ alg: 'RS256', typ: 'JWT', kid: 'local' })}.${part({ iss: issuer, iat: now(), exp: now() + HOUR, ...claims })}`;
    return `${text}.${sign('RSA-SHA256', Buffer.from(text), secret).toString('base64url')}`;
  };
  const metadata = {
    issuer, authorization_endpoint: `${address}/authorize`, token_endpoint: `${address}/token`, end_session_endpoint: `${address}/sign-out`,
    jwks_uri: `${address}/keys`, response_types_supported: ['code'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'],
  };

  const page = (answer, status, title, body) => answer.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'" })
    .end(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>${title}</title><h1>${title}</h1>${body}</html>`);
  const json = (answer, status, value) => answer.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }).end(JSON.stringify(value));
  const send = (answer, to, headers = {}) => answer.writeHead(302, { location: to, ...headers }).end();

  function authorize(request, answer, url) {
    const ask = Object.fromEntries(url.searchParams);
    if (!isHere(ask.redirect_uri)) return page(answer, 400, 'Not from here', '<p>This sign-in is only for pages on this computer.</p>');
    if (ask.response_type !== 'code' || ask.code_challenge_method !== 'S256' || !ask.code_challenge) return page(answer, 400, 'Not safe', '<p>A code with PKCE (S256) is needed.</p>');
    const known = /(?:^|; )person=(\w+)/.exec(request.headers.cookie ?? '')?.[1];
    const person = ask.person ?? known;
    if (!Object.hasOwn(PEOPLE, person ?? '')) {
      const links = Object.entries(PEOPLE).map(([id, { name, role }]) => `<li><a href="${escape(`${url.pathname}?${new URLSearchParams({ ...ask, person: id })}`)}">${escape(name)}</a> (${role})</li>`);
      return page(answer, 200, 'Who are you?', `<p>The sign-in of this computer has no passwords.</p><ul>${links.join('')}</ul>`);
    }
    const code = randomUUID();
    codes.set(code, { person, ...ask, until: now() + 60 });
    const back = new URL(ask.redirect_uri);
    back.searchParams.set('code', code);
    if (ask.state) back.searchParams.set('state', ask.state);
    return send(answer, back.href, { 'set-cookie': `person=${person}; HttpOnly; SameSite=Lax; Path=/` });
  }

  async function exchange(request, answer) {
    let body = '';
    for await (const chunk of request) if ((body += chunk).length > 10_000) return json(answer, 413, { error: 'invalid_request' });
    const { code, code_verifier: verifier = '', redirect_uri: back } = Object.fromEntries(new URLSearchParams(body));
    const known = codes.get(code);
    codes.delete(code); // works once
    if (!known || known.until < now() || known.redirect_uri !== back || createHash('sha256').update(verifier).digest('base64url') !== known.code_challenge) return json(answer, 400, { error: 'invalid_grant' });
    const { name, role, email, confirmed } = PEOPLE[known.person];
    const who = { sub: known.person, preferred_username: known.person, name };
    return json(answer, 200, {
      token_type: 'Bearer', expires_in: HOUR, scope: known.scope,
      access_token: token({ ...who, aud: audience, realm_access: { roles: [role, 'member'] } }),
      id_token: token({ sub: known.person, name, given_name: name.split(' ')[0], family_name: name.split(' ')[1], email, email_verified: confirmed, aud: known.client_id, ...(known.nonce ? { nonce: known.nonce } : {}) }),
    });
  }

  return createServer(async (request, answer) => {
    try {
      const url = new URL(request.url, address);
      if (request.method === 'OPTIONS') return answer.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }).end();
      switch (`${request.method} ${url.pathname}`) {
        case 'GET /.well-known/openid-configuration': return json(answer, 200, metadata);
        case 'GET /keys': return json(answer, 200, jwks);
        case 'GET /authorize': return authorize(request, answer, url);
        case 'POST /token': return await exchange(request, answer);
        case 'GET /sign-out': {
          const to = url.searchParams.get('post_logout_redirect_uri');
          return isHere(to) ? send(answer, to, { 'set-cookie': 'person=; Max-Age=0; Path=/' }) : page(answer, 200, 'Signed out', '');
        }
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
