// Makes the settings of Kong for every environment from routes.json, routes/, environments.json and keys/.
// Usage: node tools/gateway/build.mjs [--check]        --check writes nothing and fails when a file is not up to date
//        node tools/gateway/build.mjs key <environment>    reads the public key of the sign-in and keeps it in keys/
import { createPublicKey } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const PATH = /^\/$|^(\/([A-Za-z0-9._-]+|\{[a-z][A-Za-z0-9]*\}))+$/;
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const FIELDS = ['name', 'service', 'methods', 'path', 'answerWithin', 'open', 'below', 'kilobytes'];
/** The largest body a route may allow. try.mjs proves that the gateway has the memory for five of them at once.
 *  The limit of nginx in deployment.yaml stays above it. */
export const MOST_KILOBYTES = 10_240;
/** Doors that only the inside uses. A path with one of these words never becomes a route. */
const INSIDE = ['health', 'metrics', 'internal', 'admin', 'q', 'openapi', 'swagger-ui', 'test'];

export function problems({ routes, limits }) {
  const found = [];
  const seen = new Set();
  const doors = new Set();
  for (const route of routes) {
    const say = (text) => found.push(`${route.name}: ${text}`);
    if (!NAME.test(route.name ?? '')) say('"name" has small letters, digits and single dashes');
    if (seen.has(route.name)) say('this name is there twice');
    seen.add(route.name);
    if (!NAME.test(route.service ?? '')) say('"service" is the name of the service in the cluster');
    if (!PATH.test(route.path ?? '')) say('"path" is written like /orders/v1/orders/{id}');
    else {
      const inside = route.path.split('/').find((part) => INSIDE.includes(part.toLowerCase()));
      if (inside) say(`"${inside}" is only for the inside`);
      if (/^\/\{/.test(route.path)) say('a path must start with a fixed word, or it takes the paths of others');
    }
    if (!route.methods?.length) say('"methods" is missing');
    for (const method of route.methods ?? []) {
      if (!METHODS.includes(method)) say(`${method} is no method of our contracts`);
      const door = `${method} ${route.path?.replace(/\{[^}]*\}/g, '{}')}`;
      if (doors.has(door)) say(`${method} ${route.path} is there twice`);
      doors.add(door);
    }
    if (route.answerWithin !== undefined && !(route.answerWithin >= 1 && route.answerWithin <= 60)) say('"answerWithin" is between 1 and 60 seconds');
    if (route.open !== undefined && !(typeof route.open === 'string' && route.open.trim().length > 10)) say('"open" is the reason why no token is needed, not a switch');
    if (route.below !== undefined && (route.below !== true || !route.open || route.path === '/' || route.methods?.join() !== 'GET')) say('"below" opens every path under this one, so it is only for reading files that everybody may see (GET, with "open")');
    if (route.kilobytes !== undefined && !(Number.isInteger(route.kilobytes) && route.kilobytes > limits?.kilobytes && route.kilobytes <= MOST_KILOBYTES)) say(`"kilobytes" is a whole number above the common limit of ${limits?.kilobytes} and at most ${MOST_KILOBYTES}`);
    for (const field of Object.keys(route)) if (!FIELDS.includes(field)) say(`"${field}" is not known`);
  }
  if (!(limits?.requestsPerMinute > 0) || !(limits?.kilobytes > 0)) found.push('limits: requestsPerMinute and kilobytes are needed');
  return found;
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Exactly this path: {id} is one part, and nothing may follow, unless the route is for a folder of files. */
export const pattern = (path, below = false) => `~${path.split(/(\{[^}]*\})/).map((part) => (part.startsWith('{') ? '[^/]+' : escape(part))).join('')}${below ? '(/.*)?' : ''}$`;

/** What the gateway itself refuses gets the form of our contracts, with the codes the services use. */
const CODES = { 401: 'NOT_SIGNED_IN', 403: 'NOT_ALLOWED', 413: 'TOO_LARGE', 429: 'TOO_MANY_REQUESTS', 502: 'SYSTEM_UNAVAILABLE', 503: 'SYSTEM_UNAVAILABLE', 504: 'SYSTEM_UNAVAILABLE' };
const SAME_FORM = {
  header_filter: [`if kong.response.get_source() ~= "service" then
  kong.response.set_header("Content-Type", "application/problem+json")
  kong.response.clear_header("Content-Length")
end`],
  body_filter: [`if kong.response.get_source() ~= "service" then
  local codes = { ${Object.entries(CODES).map(([status, code]) => `[${status}] = "${code}"`).join(', ')} }
  local status = kong.response.get_status()
  local number = (kong.response.get_header("X-Request-Id") or ""):gsub("[^%w._-]", "")
  kong.response.set_raw_body(string.format('{"title":"%s","status":%d,"code":"%s","detail":"The request was refused before it reached a service.","requestId":"%s"}',
    status < 500 and "Refused" or "Unavailable", status, codes[status] or "HTTP_" .. status, number))
end`],
};

const sizeLimit = (kilobytes) => ({ name: 'request-size-limiting', config: { allowed_payload_size: kilobytes, size_unit: 'kilobytes', require_content_length: false } });

/** What only this route has. Kong takes a plugin of the route instead of the common one with the same name. */
const pluginsOf = (route) => [
  ...(route.open ? [] : [{ name: 'jwt', config: { key_claim_name: 'iss', claims_to_verify: ['exp'], uri_param_names: [] } }]),
  ...(route.kilobytes ? [sizeLimit(route.kilobytes)] : []),
];

export function build({ routes, limits }, { issuer, key }) {
  return {
    _format_version: '3.0',
    plugins: [
      { name: 'correlation-id', config: { header_name: 'X-Request-Id', generator: 'uuid', echo_downstream: true } },
      { name: 'rate-limiting', config: { minute: limits.requestsPerMinute, policy: 'local', limit_by: 'ip' } },
      sizeLimit(limits.kilobytes),
      { name: 'opentelemetry', config: { traces_endpoint: 'http://telemetry.monitoring:4318/v1/traces', resource_attributes: { 'service.name': 'api-gateway' } } },
      // Not post-function: when nginx stops a body at its own limit, Kong is still collecting the plugins for the answer,
      // one by one by priority. pre-function is the first and is there already; post-function is the last and would never run.
      { name: 'pre-function', config: SAME_FORM },
    ],
    // Kong finds the key by the issuer in the token.
    consumers: [{ username: 'sign-in', jwt_secrets: [{ key: issuer, algorithm: 'RS256', rsa_public_key: key }] }],
    services: routes.map((r) => ({
      name: r.name, url: `http://${r.service}:80`, connect_timeout: 1000, write_timeout: 10_000, read_timeout: (r.answerWithin ?? 10) * 1000,
      retries: r.methods.every((m) => m === 'GET') ? 1 : 0,
      routes: [{
        name: r.name, methods: r.methods, paths: [pattern(r.path, r.below)], strip_path: false, preserve_host: false,
        ...(pluginsOf(r).length ? { plugins: pluginsOf(r) } : {}),
      }],
    })),
  };
}

const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const target = (environment) => `assembly-kubernetes/overlays/${environment}/kong.json`;

/** The limits and common routes of routes.json, then those of routes/<feature>.json. A file for each feature, so that two people who add a path do not change the same one. */
export function routesIn(root) {
  const { routes = [], ...common } = JSON.parse(read(join(root, 'routes.json')));
  const folder = join(root, 'routes');
  const files = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.json')).sort() : [];
  return { ...common, routes: [...routes, ...files.flatMap((f) => {
    const own = JSON.parse(read(join(folder, f)));
    if (!Array.isArray(own)) throw new Error(`routes/${f} is a list of routes`);
    return own;
  })] };
}

export function run(root, { check = false } = {}) {
  const source = routesIn(root);
  const environments = JSON.parse(read(join(root, 'environments.json')));
  const wrong = problems(source).map((p) => `routes: ${p}`);
  if (wrong.length) return wrong;
  for (const [name, { issuer }] of Object.entries(environments)) {
    const text = `${JSON.stringify(build(source, { issuer, key: read(join(root, 'keys', `${name}.pem`)) }), null, 2)}\n`;
    const path = join(root, target(name));
    if (!check) writeFileSync(path, text);
    else if (!existsSync(path) || read(path) !== text) wrong.push(`${target(name)} is not up to date: run node tools/gateway/build.mjs`);
  }
  return wrong;
}

/** The key that signs tokens, from the keys a sign-in publishes. */
export function signingKey({ keys }) {
  const fitting = keys.filter((k) => k.kty === 'RSA' && (k.use ?? 'sig') === 'sig' && (k.alg ?? 'RS256') === 'RS256');
  if (fitting.length !== 1) throw new Error(`the sign-in has ${fitting.length} keys for RS256; the gateway can hold one`);
  return createPublicKey({ key: fitting[0], format: 'jwk' }).export({ type: 'spki', format: 'pem' });
}

async function fetchKey(root, environment) {
  const known = JSON.parse(read(join(root, 'environments.json')))[environment];
  if (!known) throw new Error(`environments.json has no ${environment}`);
  const get = async (url) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return response.json();
  };
  const { issuer, jwks_uri: address } = await get(`${known.issuer}/.well-known/openid-configuration`);
  if (issuer !== known.issuer) throw new Error(`this sign-in calls itself ${issuer}`);
  writeFileSync(join(root, 'keys', `${environment}.pem`), signingKey(await get(address)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [command, environment] = process.argv.slice(2);
    if (command === 'key') await fetchKey(process.cwd(), environment);
    const wrong = run(process.cwd(), { check: command === '--check' });
    for (const w of wrong) console.error(w);
    console.log(wrong.length ? `${wrong.length} problems` : 'The settings of Kong are up to date.');
    process.exitCode = wrong.length ? 1 : 0;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
