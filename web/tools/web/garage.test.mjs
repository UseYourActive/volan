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

test('what a car costs: papers, fills and expenses by kind and by month, and for 100 km', () => {
  const call = as('made-up');
  const { carId } = call('POST', 'cars', { name: 'Family car', fuel: 'PETROL' }).body;
  const costs = (query = '') => call('GET', `cars/${carId}/costs${query}`);
  const empty = costs().body;
  assert.deepEqual([empty.totalCents, empty.byKind, empty.to], [0, [], today()]);
  assert.ok(!('kilometres' in empty) && !('centsPer100Km' in empty));

  call('POST', `cars/${carId}/papers`, { kind: 'INSURANCE', validFrom: '2024-01-31', validUntil: '2025-01-30', priceCents: 1000 });
  call('POST', `cars/${carId}/papers`, { kind: 'TAX', validFrom: '2024-02-01', validUntil: '2024-12-31' }); // without a price
  const fill = { filledOn: '2024-03-01', odometerKm: 1000, amountMilli: 40_000, totalCents: 500, full: true };
  assert.equal(call('POST', `cars/${carId}/fills`, fill).status, 201);
  const year = '?from=2024-01-01&to=2024-12-31';
  assert.ok(!('kilometres' in costs(year).body), 'one reading is not enough');
  call('POST', `cars/${carId}/expenses`, { kind: 'REPAIR', spentOn: '2024-03-31', totalCents: 1000, title: 'Brakes', odometerKm: 1300 });
  call('POST', `cars/${carId}/expenses`, { kind: 'WASH', spentOn: '2025-01-01', totalCents: 9999, title: 'Too late' });

  const { from, to, totalCents, byKind, byMonth, kilometres, centsPer100Km } = costs(year).body;
  assert.deepEqual([from, to, totalCents, kilometres, centsPer100Km], ['2024-01-01', '2024-12-31', 2500, 300, 833]);
  assert.deepEqual(byKind, [{ kind: 'INSURANCE', totalCents: 1000 }, { kind: 'REPAIR', totalCents: 1000 }, { kind: 'FUEL', totalCents: 500 }]);
  assert.deepEqual(byMonth.map((m) => m.totalCents), [1000, 0, 1500, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual([byMonth[0].month, byMonth[11].month], ['2024-01', '2024-12']);
});

test('the time of the costs: twelve months up to the last day, at most 50 years', () => {
  const call = as('made-up');
  const { carId } = call('POST', 'cars', { name: 'Family car' }).body;
  const costs = (query) => call('GET', `cars/${carId}/costs${query}`);
  for (const [to, from] of [['2026-12-31', '2026-01-01'], ['2026-07-14', '2025-07-15'], ['2024-02-28', '2023-02-28']]) {
    assert.equal(costs(`?to=${to}`).body.from, from);
  }
  assert.equal(costs('?from=1978-01-01&to=2027-12-31').body.byMonth.length, 600);
  for (const query of ['?from=1978-01-01&to=2028-01-01', '?from=2026-02-02&to=2026-02-01', '?from=soon', '?to=1899-12-31']) {
    assert.equal(costs(query).status, 400, query);
  }
  assert.equal(call('POST', `cars/${carId}/costs`, {}).status, 405);
  assert.equal(call('GET', 'cars/unknown/costs').status, 404);
});
