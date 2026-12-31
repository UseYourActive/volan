// Starts the real Kong with the routes of this repository and a stand-in behind it, and knocks at every door.
// Usage: node tools/gateway/try.mjs       Needs Docker. It removes what it started.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { build } from './build.mjs';

const name = `gateway-try-${process.pid}`;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const deployment = readFileSync('assembly-kubernetes/base/deployment.yaml', 'utf8');
const image = /image: (kong\S+)/.exec(deployment)[1];
// The same settings and the same memory as in the cluster
const environment = [...deployment.matchAll(/\{ name: (KONG_\w+), value: (?:"([^"]*)"|(\S+)) \}/g)].flatMap(([, key, quoted, plain]) => ['--env', `${key}=${quoted ?? plain}`]);
/** Where nginx writes a body, inside the container. */
const bodies = `${/\{ name: KONG_PREFIX, value: (\S+) \}/.exec(deployment)[1]}/client_body_temp`;
const memory = `${/limits: \{ memory: (\d+)Mi \}/.exec(deployment)[1]}m`;
const source = JSON.parse(readFileSync('routes.json', 'utf8'));
// Until a real route allows a larger body, one made only for this try
if (!source.routes.some((r) => r.kilobytes)) source.routes.push({ name: 'try-uploads', service: 'try-uploads', methods: ['POST'], path: '/try/uploads', kilobytes: 10_240 });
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
  // Says what arrived, for any path, and how many bytes of a body
  docker('run', '--detach', '--name', `${name}-behind`, '--network', name, ...[...new Set(source.routes.map((r) => r.service))].flatMap((s) => ['--network-alias', s]),
    '--entrypoint', 'sh', image, '-c', `cat > /tmp/n.conf <<'X'
pid /tmp/n.pid; error_log /dev/stderr; events {} http { access_log off; ${['client_body', 'proxy', 'fastcgi', 'uwsgi', 'scgi'].map((t) => `${t}_temp_path /tmp/${t};`).join(' ')} server { listen 8080; client_max_body_size 0; client_body_buffer_size 11m; location / { default_type text/plain; content_by_lua_block {
  ngx.req.read_body()
  ngx.header["X-Body-Bytes"] = #(ngx.req.get_body_data() or "")
  ngx.print(ngx.req.get_method(), " ", ngx.var.uri, " ", ngx.var.http_x_request_id)
} } } }
X
exec /usr/local/openresty/nginx/sbin/nginx -e /dev/stderr -c /tmp/n.conf -g 'daemon off;'`);
  settings.services.forEach((s) => { s.url = s.url.replace(':80', ':8080'); });
  writeFileSync(join(folder, 'kong.json'), JSON.stringify(settings));
  docker('run', '--detach', '--name', name, '--network', name, '--publish', `127.0.0.1:${port}:8000`, '--volume', `${folder}:/etc/gateway:ro`,
    '--memory', memory, '--memory-swap', memory, ...environment, image);

  async function call(path, { method = 'GET', key = token(), headers = {}, body, duplex } = {}) {
    // Not AbortSignal.timeout: its timer lets Node end in the middle when the port drops the first call.
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(new Error(`${method} ${path}: no answer within 10 s`)), 10_000);
    try {
      return await fetch(`http://127.0.0.1:${port}${path}`, { method, body, duplex, headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), ...headers }, signal: patience.signal });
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
  const arrived = (answer, bytes) => assert.deepEqual([answer.status, answer.headers.get('x-body-bytes')], [200, String(bytes)]);
  for (const r of source.routes) {
    const path = r.path.replace(/\{[^}]*\}/g, '4711');
    const most = r.kilobytes ?? source.limits.kilobytes;
    for (const method of r.methods.filter((m) => ['POST', 'PUT', 'PATCH'].includes(m))) {
      for (const [how, send] of [
        ['', (kilobytes) => call(path, { method, body: Buffer.alloc(kilobytes * 1024, 'x') })],
        [' without Content-Length', (kilobytes) => call(path, { method, body: new Blob([Buffer.alloc(kilobytes * 1024, 'x')]).stream(), duplex: 'half' })],
      ]) {
        check(`${method} ${path} takes ${most} KB${how}`, async () => arrived(await send(most), most * 1024));
        check(`${method} ${path} refuses ${most + 1} KB${how}`, async () => refusal(await send(most + 1), 413, 'TOO_LARGE'));
      }
    }
  }
  const MB = 1024 ** 2;
  const pause = () => new Promise((done) => setTimeout(done, 100));
  /** What the gateway holds on its disk right now. Not execFileSync: it would stop the sending. */
  const onDisk = async () => Number.parseInt((await promisify(execFile)('docker', ['exec', name, 'du', '-sk', bodies])).stdout, 10);
  /** Sends a body in pieces, because fetch loses an answer that comes while it still writes. "answer" is empty until it is there. */
  function sending(path, { method, headers }) {
    const upload = request({ host: '127.0.0.1', port, path, method, headers });
    const state = { answer: undefined, error: undefined, end: () => upload.end(), stop: () => upload.destroy() };
    upload.on('response', async (answer) => {
      try {
        const parts = [];
        for await (const part of answer) parts.push(part);
        state.answer = new Response(Buffer.concat(parts), { status: answer.statusCode, headers: answer.headers });
      } catch (error) { state.error ??= error; }
    });
    // The gateway closes while the caller still writes. That is a failure only when no answer came.
    upload.on('error', (error) => { state.error ??= error; });
    const piece = Buffer.alloc(MB, 'x');
    state.write = async (megabytes) => {
      for (let i = 0; i < megabytes && !upload.destroyed && !state.answer; i++) await new Promise((done) => { upload.write(piece, () => done()); });
    };
    state.answered = async () => {
      for (const until = Date.now() + 10_000; !state.answer && Date.now() < until; await pause()) if (state.error) throw state.error;
      assert.ok(state.answer, 'no answer within 10 s');
      return state.answer;
    };
    return state;
  }
  check('POST /app/error-report without Content-Length is refused at 11 MB, before the body ends', async () => {
    // Without "end" the last chunk never comes: the gateway deletes the file with the call, so a look afterwards proves nothing.
    const upload = sending('/app/error-report', { method: 'POST', headers: { 'transfer-encoding': 'chunked' } });
    const looks = [];
    const look = async () => looks.push(await onDisk());
    try {
      // Below the limit first, to see that the looks find the file at all.
      await upload.write(8);
      for (let i = 0; i < 20 && !(looks.at(-1) >= 7 * 1024); i++) { await look(); await pause(); }
      assert.ok(looks.at(-1) >= 7 * 1024, `the body is not where this check looks: ${looks.at(-1)} KB`);
      const rest = upload.write(56);
      for (const until = Date.now() + 10_000; !upload.answer && Date.now() < until; await pause()) await look();
      await look();
      const seen = `at most ${Math.max(...looks)} KB on disk in ${looks.length} looks`;
      assert.ok(upload.answer, `no answer within 10 s, ${seen}`);
      await rest;
      await refusal(upload.answer, 413, 'TOO_LARGE');
      assert.ok(Math.max(...looks) <= 12 * 1024, seen);
      console.log(`      ${seen}`);
    } finally {
      upload.stop();
    }
  });
  const large = source.routes.filter((r) => r.kilobytes).sort((a, b) => b.kilobytes - a.kilobytes)[0];
  check(`five bodies of ${large.kilobytes} KB at the same time fit into ${memory} of memory`, async () => {
    const path = large.path.replace(/\{[^}]*\}/g, '4711');
    const body = Buffer.alloc(large.kilobytes * 1024, 'x');
    // Each holds back its last byte until all others are there too.
    const uploads = Array.from({ length: 5 }, () => {
      const upload = request({ host: '127.0.0.1', port, path, method: large.methods[0], headers: { authorization: `Bearer ${token()}`, 'content-length': body.length }, timeout: 10_000 });
      upload.on('timeout', () => upload.destroy(new Error('no answer within 10 s')));
      const status = new Promise((done, failed) => { upload.on('error', failed); upload.on('response', (answer) => { answer.resume(); done([answer.statusCode, answer.headers['x-body-bytes']]); }); });
      const sent = new Promise((done) => { upload.write(body.subarray(1), done); });
      return { upload, status, sent };
    });
    const answers = Promise.all(uploads.map((u) => u.status));
    await Promise.race([Promise.all(uploads.map((u) => u.sent)), answers]);
    for (const { upload } of uploads) upload.end('x');
    assert.deepEqual(await answers, uploads.map(() => [200, String(body.length)]));
    // A worker that ran out of memory is replaced at once, so only the kernel tells.
    assert.match(docker('exec', name, 'cat', '/sys/fs/cgroup/memory.events'), /^oom_kill 0$/m);
    console.log(`      at most ${Math.round(docker('exec', name, 'cat', '/sys/fs/cgroup/memory.peak') / 1024 ** 2)} MB were used, files in memory included`);
  });
  for (const [how, size] of [['', { 'content-length': 12 * MB }], [' without Content-Length', { 'transfer-encoding': 'chunked' }]]) {
    const path = large.path.replace(/\{[^{}]*\}/g, '4711');
    check(`${large.methods[0]} ${path} refuses 12 MB${how}, more than the whole gateway takes`, async () => {
      const upload = sending(path, { method: large.methods[0], headers: { authorization: `Bearer ${token()}`, ...size } });
      try {
        await upload.write(12);
        upload.end();
        await refusal(await upload.answered(), 413, 'TOO_LARGE');
      } finally {
        upload.stop();
      }
    });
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
