import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read } from './alarm-ticket.mjs';
import { plan } from './flag-tickets.mjs';
import { partsOf } from './settings.mjs';

const project = partsOf([{ name: 'my-shop-devtools', kind: 'devtools' }, { name: 'my-shop-gitops', kind: 'gitops' }, { name: 'my-shop-orders', kind: 'business-service' }]);

test('an alarm goes to the service it names, else to gitops', () => {
  const alarm = { name: 'Errors', environment: 'prod', service: 'orders', text: '12 errors', step: 'Open the traces' };
  const { repository, ticket } = read(alarm, project);
  assert.equal(repository, 'my-shop-orders');
  assert.deepEqual(ticket.labels.slice(0, 2), ['type:bug', 'P0']);
  assert.match(ticket.body, /Open the traces/);
  assert.equal(read({ ...alarm, service: 'unknown' }, project).repository, 'my-shop-gitops');
  assert.equal(read({ ...alarm, environment: 'test' }, project).ticket.labels[1], 'P1');
  assert.throws(() => read({ ...alarm, environment: 'moon' }, project), /environment/);
});

test('in a repository of the whole project the alarm says which folder it is about', () => {
  const parts = partsOf([{ name: 'my-shop', kind: 'project', parts: [{ name: 'my-shop-devtools', kind: 'devtools', folder: '' }, { name: 'my-shop-gitops', kind: 'gitops', folder: 'gitops' }, { name: 'my-shop-orders', kind: 'business-service', folder: 'services/orders' }] }]);
  const { repository, ticket } = read({ name: 'Errors', environment: 'test', service: 'orders' }, parts);
  assert.equal(repository, 'my-shop');
  assert.match(ticket.body, /`services\/orders\/`/);
});

test('words from outside stay words', () => {
  const { ticket, mark } = read({ name: 'Errors', environment: 'test', service: 'orders', text: 'a --> ![x](http://y) @someone\n## New task `rm`' }, project);
  assert.doesNotMatch(ticket.body.split('## First step')[0], /@|!\[|`|\n## New/);
  assert.equal(mark, '<!-- alarm:test/orders/Errors -->');
});

test('a switch gets its ticket two weeks before its end, once', () => {
  const flags = { 'new-search': { purpose: 'The new search', until: '2027-03-31' }, 'order-cancellation': { purpose: 'Stays' } };
  const ask = (day, bodies = []) => plan({ now: Date.parse(day), service: 'orders', flags, bodies });
  assert.deepEqual(ask('2027-03-01'), []);
  const [ticket] = ask('2027-03-20');
  assert.match(ticket.title, /new-search/);
  assert.ok(ticket.labels.includes('P2'));
  assert.ok(ask('2027-04-02')[0].labels.includes('P1'));
  assert.deepEqual(ask('2027-03-20', [ticket.body]), []);
});
