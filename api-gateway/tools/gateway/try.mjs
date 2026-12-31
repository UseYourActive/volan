// Starts the real Kong with the routes of this repository and a stand-in behind it, and knocks at every door.
// Usage: node tools/gateway/try.mjs       Needs Docker. It removes what it started.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { build } from './build.mjs';

const name = `gateway-try-${process.pid}`;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const image = /image: (kong\S+)/.exec(readFileSync('assembly-kubernetes/base/deployment.yaml', 'utf8'))[1];
const source = JSON.parse(readFileSync('routes.json', 'utf8'));
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
const issuer = 'https://try-identity';

function token({ key = privateKey, iss = issuer, seconds = 600 } = {}) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const text = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss, sub: 'anna', exp: Math.floor(Date.now() / 1000) + seconds })}`;
  return `${text}.${sign('RSA-SHA256', Buffer.from(text), key).toString('base64url')}`;
}

const freePort = () => new Promise((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });

const folder = resolve('.local/try');
mkdirSync(folder, { recursive: true });
// A small limit, so that reaching it takes no time. The other values are the real ones.
const PER_MINUTE = 100;
const settings = build({ ...source, limits: { ...source.limits, requestsPerMinute: PER_MINUTE } }, { issuer, key: publicKey.export({ type: 'spki', format: 'pem' }) });
writeFileSync(join(folder, 'kong.json'), JSON.stringify(settings));
const started = Date.now();
try {
  const port = await freePort();
  docker('network', 'create', name);
  // Says what arrived, for any path
  docker('run', '--detach', '--name', `${name}-behind`, '--network', name, ...[...new Set(source.routes.map((r) => r.service))].flatMap((s) => ['--network-alias', s]),
    '--entrypoint', 'sh', image, '-c', `cat > /tmp/n.conf <<'X'
pid /tmp/n.pid; error_log /dev/stderr; events {} http { access_log off; ${['client_body', 'proxy', 'fastcgi', 'uwsgi', 'scgi'].map((t) => `${t}_temp_path /tmp/${t};`).join(' ')} server { listen 8080; location / { default_type text/plain; return 200 "$request_method $uri $http_x_request_id"; } } }
X
exec /usr/local/openresty/nginx/sbin/nginx -e /dev/stderr -c /tmp/n.conf -g 'daemon off;'`);
  settings.services.forEach((s) => { s.url = s.url.replace(':80', ':8080'); });
  writeFileSync(join(folder, 'kong.json'), JSON.stringify(settings));
  docker('run', '--detach', '--name', name, '--network', name, '--publish', `127.0.0.1:${port}:8000`, '--volume', `${folder}:/etc/gateway:ro`,
    '--env', 'KONG_DATABASE=off', '--env', 'KONG_DECLARATIVE_CONFIG=/etc/gateway/kong.json', '--env', 'KONG_ADMIN_LISTEN=off',
    '--env', 'KONG_HEADERS=off', '--env', 'KONG_NGINX_WORKER_PROCESSES=1', image);

  async function call(path, { method = 'GET', key = token(), headers = {}, body } = {}) {
    // Not AbortSignal.timeout: its timer lets Node end in the middle when the port drops the first call.
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(new Error(`${method} ${path}: no answer within 10 s`)), 10_000);
    try {
      return await fetch(`http://127.0.0.1:${port}${path}`, { method, body, headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), ...headers }, signal: patience.signal });
    } finally {
      clearTimeout(timer);
    }
  }
  for (let i = 0; ; i++) {
    try { await call('/'); break; } catch (error) {
      if (i === 60) throw new Error(`Kong does not start: ${docker('logs', '--tail', '20', name)} ${error.message}`);
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  /** Refused by the gateway itself, in the form of our contracts. */
  async function refusal(answer, status, code) {
    assert.equal(answer.status, status);
    assert.equal(answer.headers.get('content-type'), 'application/problem+json');
    const problem = await answer.json();
    assert.deepEqual([problem.status, problem.code, problem.requestId], [status, code, answer.headers.get('x-request-id')]);
    assert.ok(problem.requestId && problem.title && problem.detail);
  }

  const checks = [];
  const check = (what, work) => checks.push([what, work]);
  for (const r of source.routes) {
    const path = r.path.replace(/\{[^}]*\}/g, '4711');
    for (const method of r.methods) {
      check(`${method} ${path} arrives unchanged, with a request number`, async () => {
        const answer = await call(path, { method });
        assert.equal(answer.status, 200);
        const text = await answer.text();
        assert.match(text, new RegExp(`^${method} ${path} [0-9a-f-]{36}$`));
        assert.equal(answer.headers.get('x-request-id'), text.split(' ')[2]);
      });
      if (r.open) continue;
      check(`${method} ${path} needs a token`, async () => refusal(await call(path, { method, key: null }), 401, 'NOT_SIGNED_IN'));
    }
    const open = source.routes.some((o) => o.below && `${path}/`.startsWith(`${o.path}/`));
    check(`${path}/more leads ${open ? 'to the files' : 'nowhere'}`, async () => assert.equal((await call(`${path}/more-that-is-not-there/x`)).status, open ? 200 : 404));
  }
  const closed = source.routes.find((r) => !r.open);
  if (closed) {
    const path = closed.path.replace(/\{[^}]*\}/g, '4711');
    const [method] = closed.methods;
    const refused = async (options) => assert.equal((await call(path, { method, ...options })).status, 401);
    check('a token of a stranger is refused', () => refused({ key: token({ key: stranger }) }));
    check('a token of another sign-in is refused', () => refused({ key: token({ iss: 'https://other' }) }));
    check('a token that has ended is refused', () => refused({ key: token({ seconds: -60 }) }));
    check('a token in the address is refused, because addresses are logged', async () => assert.equal((await call(`${path}?jwt=${token()}`, { method, key: null })).status, 401));
    check('the number a caller sends is kept', async () => assert.equal((await call(path, { method, headers: { 'x-request-id': 'complaint-4711' } })).headers.get('x-request-id'), 'complaint-4711'));
  }
  const writing = source.routes.find((r) => r.methods.includes('POST'));
  if (writing) {
    check('a body that is too large is refused', async () => refusal(
      await call(writing.path.replace(/\{[^}]*\}/g, '4711'), { method: 'POST', body: 'x'.repeat((source.limits.kilobytes + 1) * 1024) }), 413, 'TOO_LARGE'));
  }
  for (const path of ['/health/ready', '/q/openapi', '/metrics', '/nothing', '/app-other', '/orders/../health/ready', '//health/ready', '/%68ealth/ready']) {
    check(`${path} leads nowhere`, async () => refusal(await call(path), 404, 'HTTP_404'));
  }
  check('the answers do not name the gateway', async () => assert.doesNotMatch(JSON.stringify([...(await call('/nothing')).headers]), /kong/i));
  // Last, because it uses up what is left of this minute
  check(`more than ${PER_MINUTE} calls a minute are slowed down`, async () => {
    const path = source.routes[0].path.replace(/\{[^}]*\}/g, '4711');
    const seen = new Set();
    // In waves, because the gateway counts a call after it has let it pass. Enough of them also when a new minute starts.
    for (let wave = 0; wave < 3 * PER_MINUTE / 20 && !seen.has(429); wave++) {
      for (const { status } of await Promise.all(Array.from({ length: 20 }, () => call(path, { method: source.routes[0].methods[0] })))) seen.add(status);
    }
    assert.ok(seen.has(429), [...seen].join());
  });

  let failed = 0;
  for (const [what, work] of checks) {
    try { await work(); console.log(`ok    ${what}`); } catch (error) { failed += 1; console.log(`FAIL  ${what}: ${error.message.split('\n').slice(0, 6).join(' ')}`); }
  }
  console.log(`${checks.length - failed} of ${checks.length} passed after ${Math.round((Date.now() - started) / 1000)} s`);
  if (failed) { console.log(docker('logs', '--tail', '30', name)); process.exitCode = 1; }
} finally {
  for (const args of [['rm', '--force', '--volumes', name, `${name}-behind`], ['network', 'rm', name]]) {
    try { docker(...args); } catch { /* it was never started */ }
  }
}
