import assert from 'node:assert/strict';
import { test } from 'node:test';
import { garage } from '../../localdeployment/stand-ins/garage.mjs';

const DAY = 86_400_000;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Sofia' }).format(new Date());
const inDays = (days) => new Date(Date.parse(today()) + days * DAY).toISOString().slice(0, 10);

/** Calls the played service as this person. */
function as(person, service = garage()) {
  const token = Buffer.from(JSON.stringify({ sub: person, realm_access: { roles: ['member'] } })).toString('base64url');
  let clicks = 0;
  return (method, path, said) => service({
    method, url: new URL(`/garage/v1/${path}`, 'http://127.0.0.1'), headers: { authorization: `Bearer a.${token}.b`, 'idempotency-key': `click ${++clicks}` }, body: said && JSON.stringify(said),
  });
}

test('what ends next: the current papers of all cars in use, the soonest first, and the missing kinds', () => {
  const call = as('made-up');
  assert.deepEqual(call('GET', 'deadlines').body, { papers: [], cars: [] });
  const [family, van, sold] = ['Family car', 'Old van', 'Sold car'].map((name) => call('POST', 'cars', { name }).body.carId);
  const add = (carId, kind, days) => call('POST', `cars/${carId}/papers`, { kind, validFrom: '2020-01-01', validUntil: inDays(days) });
  add(family, 'INSURANCE', 90);
  add(family, 'INSPECTION', -400); // history, because the next one is there
  add(family, 'INSPECTION', -3);
  add(van, 'TAX', 12);
  add(sold, 'TAX', 1);
  call('PUT', `cars/${sold}/archive`);

  const { papers, cars } = call('GET', 'deadlines').body;
  assert.deepEqual(papers.map((p) => [p.carName, p.kind, p.daysLeft]), [['Family car', 'INSPECTION', -3], ['Old van', 'TAX', 12], ['Family car', 'INSURANCE', 90]]);
  assert.deepEqual(cars, [
    { carId: van, name: 'Old van', missing: ['INSURANCE', 'INSPECTION', 'VIGNETTE'] },
    { carId: family, name: 'Family car', missing: ['VIGNETTE', 'TAX'] },
  ]);
  assert.equal(call('POST', 'deadlines', {}).status, 405);
});

test('nobody sees what ends for another', () => {
  const service = garage();
  assert.ok(as('anna', service)('GET', 'deadlines').body.papers.length > 20);
  assert.deepEqual(as('ben', service)('GET', 'deadlines').body, { papers: [], cars: [] });
});
