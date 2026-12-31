import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deployed, next, shortName, titleOf, versions } from './deploy.mjs';
import { mergeWhenGreen } from './gh.mjs';

const sha = (c) => c.repeat(40);
const ask = (input) => next({ tried: new Set(), now: sha('a'), service: 'orders', environment: 'test', ...input });

test('the newest version with green checks is brought', () => {
  const commits = [{ sha: sha('d'), ready: false }, { sha: sha('c'), ready: true }, { sha: sha('b'), ready: true }, { sha: sha('a'), ready: true }];
  assert.equal(ask({ commits }), sha('c'));
  assert.equal(ask({ commits, now: undefined }), sha('c'));
});

test('nothing happens when the newest green version runs already', () => {
  assert.equal(ask({ commits: [{ sha: sha('b'), ready: false }, { sha: sha('a'), ready: false }] }), null);
  assert.equal(ask({ commits: [{ sha: sha('b'), ready: false }] }), null);
});

test('a version that was taken back does not return by itself, the next one does', () => {
  const tried = new Set([titleOf('orders', sha('b'), 'test')]);
  assert.equal(ask({ commits: [{ sha: sha('b'), ready: true }, { sha: sha('a'), ready: true }], tried }), null);
  assert.equal(ask({ commits: [{ sha: sha('c'), ready: true }, { sha: sha('b'), ready: true }], tried }), sha('c'));
});

test('only what runs in a cluster is deployed, under its short name', () => {
  const repositories = [{ name: 'my-shop-devtools', kind: 'devtools' }, { name: 'my-shop-orders', kind: 'business-service' }, { name: 'my-shop-commons', kind: 'library' }];
  assert.deepEqual(deployed(repositories).map((r) => shortName(r.name, repositories)), ['orders']);
});

test('in one repository a service has a version only where it was built, and a part without images where its folder changed', async () => {
  const day = (n) => `2026-12-${10 + n}T00:00:00Z`;
  // Newest first: 5 changed a document, 4 the routes, 3 the service, 1 runs
  const history = [5, 4, 3, 2, 1].map((n) => ({ sha: `c${n}`, commit: { committer: { date: day(n) } } }));
  const red = new Set();
  const ask = async (path) => {
    if (path.includes('path=api-gateway')) return [history[1]];
    if (path.includes('path=')) return [];
    const one = /commits\/(c\d)(\/check-runs)?/.exec(path);
    if (one?.[2]) return { check_runs: [{ conclusion: red.has(one[1]) ? 'failure' : 'success' }] };
    return one ? history.find((c) => c.sha === one[1]) : history;
  };
  const images = async (_, sha) => (['c3', 'c1'].includes(sha) ? { app: 'x' } : null);
  const ready = async (part, now) => (await versions(part, now, { ask, images })).filter((c) => c.ready).map((c) => c.sha);
  const orders = { kind: 'business-service', folder: 'services/orders' };
  const gateway = { kind: 'api-gateway', folder: 'api-gateway' };
  assert.deepEqual(await ready(orders, 'c1'), ['c3']);
  assert.deepEqual(await ready(orders, 'c3'), []);
  assert.deepEqual(await ready({ ...orders, folder: '' }, 'c1'), ['c5'], 'in a repository of its own every commit is one');
  assert.deepEqual(await ready(gateway, 'c1'), ['c5'], 'the newest one holds the change too');
  assert.deepEqual(await ready(gateway, 'c4'), []);
  assert.deepEqual(await ready({ ...gateway, folder: 'never-committed' }, null), []);
  red.add('c5'); red.add('c4');
  assert.deepEqual(await ready(gateway, 'c1'), [], 'what is older than the change does not count');
});

test('merging waits until GitHub knows the new commit, but not for ever', async () => {
  const original = globalThis.fetch;
  const asked = async (late) => {
    let calls = 0;
    globalThis.fetch = async () => new Response(JSON.stringify(calls++ < late ? { errors: [{ message: 'Failed to add PR #1: expected head oid does not match the current head oid' }] } : {}), { status: 200 });
    await mergeWhenGreen({ number: 1, id: 'x', sha: sha('a') }, { wait: 0 });
    return calls;
  };
  try {
    assert.equal(await asked(2), 3);
    await assert.rejects(asked(99), /does not match/);
  } finally {
    globalThis.fetch = original;
  }
});
