import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build, MOST_KILOBYTES, pattern, problems, routesIn, run, signingKey } from './build.mjs';

const limits = { requestsPerMinute: 300, kilobytes: 64 };
const good = { name: 'order', service: 'orders', methods: ['GET'], path: '/orders/v1/orders/{id}' };
const wrong = (...routes) => problems({ limits, routes }).join('\n');

test('the routes of this repository are complete and kong.json is up to date', () => {
  assert.deepEqual(run(fileURLToPath(new URL('../../', import.meta.url)), { check: true }), []);
});

test('every feature has a file of its own, and a door that is in two of them is refused', () => {
  const root = mkdtempSync(join(tmpdir(), 'routes-'));
  try {
    const save = (path, content) => writeFileSync(join(root, path), JSON.stringify(content));
    save('routes.json', { limits, routes: [{ ...good, name: 'start' }] });
    assert.deepEqual(routesIn(root).routes.map((r) => r.name), ['start'], 'a project without the folder');
    mkdirSync(join(root, 'routes'));
    save('routes/orders.json', [good]);
    save('routes/invoices.json', [{ ...good, name: 'invoice', path: '/orders/v1/invoices/{id}' }]);
    assert.deepEqual(routesIn(root).routes.map((r) => r.name), ['start', 'invoice', 'order']);
    assert.deepEqual(routesIn(root).limits, limits);
    assert.match(problems(routesIn(root)).join(), /order: GET \/orders\/v1\/orders\/\{id\} is there twice/);
    save('routes/orders.json', { routes: [good] });
    assert.throws(() => routesIn(root), /routes\/orders\.json is a list/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a complete route has no problem', () => assert.equal(wrong(good), ''));

for (const [what, route, text] of [
  ['a door of the inside', { path: '/orders/internal/orders' }, /only for the inside/],
  ['the health of a service', { path: '/health/ready' }, /only for the inside/],
  ['a path that takes everything', { path: '/{anything}' }, /fixed word/],
  ['a pattern somebody wrote by hand', { path: '/orders/.*' }, /written like/],
  ['no methods', { methods: [] }, /methods/],
  ['an unknown method', { methods: ['TRACE'] }, /TRACE/],
  ['no token without a reason', { open: true }, /reason/],
  ['a very patient route', { answerWithin: 600 }, /between 1 and 60/],
  ['a whole folder that needs a token', { below: true }, /files that everybody/],
  ['a whole folder that can be changed', { below: true, open: 'Files for everybody', methods: ['GET', 'POST'] }, /files that everybody/],
  ...[0, 64, 10_241, 1.5, '10', null].map((kilobytes) => [`a body of ${JSON.stringify(kilobytes)} kilobytes`, { kilobytes }, /"kilobytes" is a whole number above the common limit of 64 and at most 10240/]),
  ['a misspelled field', { opne: 'because of the status page' }, /not known/],
]) {
  test(`refused: ${what}`, () => assert.match(wrong({ ...good, ...route }), text));
}
test('refused: two routes for the same door', () => assert.match(wrong(good, { ...good, name: 'other', path: '/orders/v1/orders/{orderId}' }), /twice/));
test('refused: no limits', () => assert.match(problems({ routes: [good] }).join(), /limits/));

test('a pattern takes exactly its path', () => {
  const matches = (path, text) => new RegExp(`^${pattern(path).slice(1)}`).test(text);
  assert.ok(matches('/orders/v1/orders/{id}', '/orders/v1/orders/7'));
  for (const text of ['/orders/v1/orders', '/orders/v1/orders/7/x', '/orders/v1/orders/', '/orders/v1/ordersX7']) assert.ok(!matches('/orders/v1/orders/{id}', text), text);
  assert.ok(!matches('/a.b', '/axb'));
});

test('a folder of files is open below, and its neighbours are not', () => {
  const folder = { name: 'web', service: 'web', methods: ['GET'], path: '/app', below: true, open: 'The files of the client' };
  assert.equal(wrong(folder, { name: 'start', service: 'web', methods: ['GET'], path: '/', open: 'Leads to the client' }), '');
  const matches = (text) => new RegExp(`^${pattern('/app', true).slice(1)}`).test(text);
  assert.deepEqual(['/app', '/app/', '/app/orders/7', '/application', '/x/app'].map(matches), [true, true, true, false, false]);
  assert.ok(new RegExp(`^${pattern('/').slice(1)}`).test('/') && !new RegExp(`^${pattern('/').slice(1)}`).test('/orders'));
});

test('every route asks for a token, unless it says why not', () => {
  const { services } = build({ limits, routes: [good, { ...good, name: 'status', path: '/status', open: 'The status page has no users' }] }, { issuer: 'x', key: 'y' });
  assert.equal(services[0].routes[0].plugins[0].name, 'jwt');
  assert.equal(services[1].routes[0].plugins, undefined);
});

test('a route may allow a larger body, and only this one', () => {
  const large = { ...good, name: 'photos', path: '/photos', methods: ['POST'], kilobytes: 10_240 };
  assert.equal(wrong({ ...good, kilobytes: 65 }, large), '');
  const { plugins, services } = build({ limits, routes: [good, large, { ...large, name: 'open', open: 'Everybody may send one' }] }, { issuer: 'x', key: 'y' });
  const size = (list) => list.filter((p) => p.name === 'request-size-limiting').map((p) => p.config);
  const config = (kilobytes) => ({ allowed_payload_size: kilobytes, size_unit: 'kilobytes', require_content_length: false });
  assert.deepEqual(size(plugins), [config(64)]);
  assert.deepEqual(services.map((s) => size(s.routes[0].plugins)), [[], [config(10_240)], [config(10_240)]]);
  assert.deepEqual(services.map((s) => s.routes[0].plugins.some((p) => p.name === 'jwt')), [true, true, false]);
});

test('refusals get our form from the first plugin, because the last one does not run when nginx stops a body', () => {
  const { plugins, services } = build({ limits, routes: [good] }, { issuer: 'x', key: 'y' });
  const all = [...plugins, ...services.flatMap((s) => s.routes[0].plugins)];
  const [form] = all.filter((p) => p.name === 'pre-function');
  assert.deepEqual(Object.keys(form.config), ['header_filter', 'body_filter']);
  assert.match(form.config.body_filter[0], /\[413\] = "TOO_LARGE"/);
  assert.ok(!all.some((p) => p.name === 'post-function'));
});

const deployment = readFileSync(new URL('../../assembly-kubernetes/base/deployment.yaml', import.meta.url), 'utf8');

test('nginx has a limit for every body, above the largest a route may allow', () => {
  const [, number, unit] = /^ *- \{ name: KONG_NGINX_HTTP_CLIENT_MAX_BODY_SIZE, value: "?(\d+)([kmg]?)"? \}/im.exec(deployment) ?? assert.fail('the limit is missing, and without it nginx takes every size');
  const kilobytes = number * { '': 1 / 1024, k: 1, m: 1024, g: 1024 ** 2 }[unit.toLowerCase()];
  assert.ok(kilobytes > 0, 'for nginx 0 means no limit');
  assert.ok(kilobytes > MOST_KILOBYTES, `${kilobytes} KB is not above ${MOST_KILOBYTES} KB`);
});

test('the bodies on the disk of the gateway cannot fill the machine', () => assert.match(deployment, /^ *- name: tmp\n(?: *#.*\n)* *emptyDir: \{ sizeLimit: 1Gi \}$/m));

test('a call that changes something is never repeated', () => {
  const { services } = build({ limits, routes: [good, { ...good, name: 'orders', methods: ['GET', 'POST'] }] }, { issuer: 'x', key: 'y' });
  assert.deepEqual(services.map((s) => s.retries), [1, 0]);
});

test('the key of the sign-in is found among its keys', () => {
  const jwk = (use) => ({ ...generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({ format: 'jwk' }), use, alg: use === 'sig' ? 'RS256' : 'RSA-OAEP' });
  assert.match(signingKey({ keys: [jwk('enc'), jwk('sig')] }), /BEGIN PUBLIC KEY/);
  assert.throws(() => signingKey({ keys: [jwk('sig'), jwk('sig')] }), /2 keys/);
});
