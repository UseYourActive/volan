import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { changed, placeOf, repositories, standIns, tight, unready, unwell } from './plan.mjs';

const project = [
  { name: 'my-shop-devtools', kind: 'devtools' }, { name: 'my-shop-documentation', kind: 'documentation' }, { name: 'my-shop-gitops', kind: 'gitops' },
  { name: 'my-shop-orders', kind: 'business-service' }, { name: 'my-shop-api-gateway', kind: 'api-gateway' }, { name: 'my-shop-prices', kind: 'business-service' },
];
const app = (name, sha, { sync = 'Synced', health = 'Healthy', phase = 'Succeeded' } = {}) => ({
  metadata: { name }, spec: { source: { targetRevision: sha } }, status: { sync: { status: sync }, health: { status: health }, operationState: { phase } },
});

test('only what a cluster needs and what is on this computer is taken', () => {
  const found = repositories(project, '/work/my-shop-devtools', (_, path) => !path.endsWith('prices'));
  assert.deepEqual(found.map((r) => r.short), ['gitops', 'orders', 'api-gateway']);
  assert.deepEqual(found.filter(changed).map((r) => r.short), ['orders', 'api-gateway']);
});

test('in a repository of the whole project the parts are its folders', () => {
  const parts = [{ name: 'my-shop-devtools', kind: 'devtools', repo: 'my-shop', folder: '' }, { name: 'my-shop-orders', kind: 'business-service', repo: 'my-shop', folder: 'services/orders' }];
  const [orders] = repositories(parts, resolve('/work/my-shop'), () => true);
  assert.deepEqual([orders.short, orders.folder], ['orders', resolve('/work/my-shop/services/orders')]);
  assert.equal(placeOf(parts[0], resolve('/work/my-shop')), resolve('/work/my-shop'));
});

test('a stand-in plays what does not run here, and stops when it does', () => {
  const orders = { short: 'orders', kind: 'business-service' };
  assert.deepEqual(standIns(['catalog-v1', 'catalog-v2', 'orders-v1'], [orders]), ['alarms', 'catalog', 'login']);
  assert.deepEqual(standIns(['catalog-v1'], [orders, { short: 'catalog', kind: 'business-service' }]), ['alarms', 'login']);
});

test('ready means: the wanted version, applied, tried and healthy', () => {
  const expected = [{ name: 'orders', sha: 'new' }];
  const words = (...apps) => unready(apps, expected).join();
  assert.equal(words(app('orders', 'new'), app('monitoring', 'main')), '');
  assert.match(words(), /not known yet/);
  assert.match(words(app('orders', 'old')), /version before/);
  assert.match(words(app('orders', 'new', { sync: 'OutOfSync' })), /being applied/);
  assert.match(words(app('orders', 'new', { sync: 'OutOfSync', phase: 'Failed' })), /tries again/);
  assert.match(words(app('orders', 'new', { phase: 'Running' })), /running/); // its smoke test
  assert.match(words(app('orders', 'new', { health: 'Progressing' })), /starting/);
  assert.match(words(app('orders', 'new'), app('monitoring', 'main', { health: 'Degraded' })), /monitoring/);
});

test('a program that does not run says why, also when no container of it knows', () => {
  const pod = (status) => unwell({ metadata: { namespace: 'data', name: 'postgres-1' }, status });
  assert.equal(pod({ phase: 'Running', containerStatuses: [{ state: { running: {} } }] }), null);
  assert.equal(pod({ phase: 'Succeeded' }), null);
  assert.equal(pod({ phase: 'Failed', reason: 'Evicted', message: 'The node was low on resource: ephemeral-storage.' }), 'data/postgres-1: Failed Evicted The node was low on resource: ephemeral-storage.');
  assert.match(pod({ phase: 'Pending', conditions: [{ type: 'PodScheduled', status: 'False', reason: 'Unschedulable', message: 'had untolerated taint disk-pressure' }] }), /Unschedulable had untolerated/);
  assert.match(pod({ phase: 'Running', containerStatuses: [{ state: { waiting: { reason: 'CrashLoopBackOff', message: 'back-off' } } }] }), /CrashLoopBackOff/);
});

test('every image of the surroundings has a fixed version', () => {
  const folder = new URL('manifests/', import.meta.url);
  const images = readdirSync(folder).flatMap((f) => [...readFileSync(new URL(f, folder), 'utf8').matchAll(/image: (\S+)/g)].map((m) => m[1]));
  assert.ok(images.length >= 4);
  for (const image of images) assert.match(image, /:[\w.-]*\d|@sha256:/);
});

test('the tests, the compose files and the cluster use the same PostgreSQL', () => {
  // An update from outside changes only the compose file, and then the tests prove nothing about what runs.
  const root = new URL('../../', import.meta.url);
  const files = execFileSync('git', ['ls-files', '-z', '--', '*.yaml', '*.yml', '*.properties'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  const places = files.flatMap((f) => [...readFileSync(new URL(f, root), 'utf8').matchAll(/(?:image: |image-name=)(postgres:\S+)/g)].map((m) => ({ f, image: m[1] })));
  assert.ok(places.some(({ f }) => f === 'tools/local/manifests/postgres.yaml'));
  assert.equal(new Set(places.map(({ image }) => image)).size, 1, places.map(({ f, image }) => `${f}: ${image}`).join('\n'));
});

test('the cluster does not start on a disk that it would fill', () => {
  const GB = 1024 ** 3;
  assert.deepEqual(tight([{ place: 'D:', free: 15 * GB }]), []);
  assert.deepEqual(tight([{ place: 'C:', free: 1.8 * GB }]), ['C: has only 1.8 GB free, and 15 are needed']);
});
