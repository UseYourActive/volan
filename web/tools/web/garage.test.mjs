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

test('a proposal has the days of its rule, and the price of a vignette', () => {
  const call = as('made-up');
  const [dated, undated] = [{ name: 'New car', year: 2025 }, { name: 'Trailer' }].map((car) => call('POST', 'cars', car).body.carId);
  const ask = (query, car = undated) => { const { status, body } = call('GET', `cars/${car}/paper-proposal?${query}`); return status === 200 ? [body.validFrom, body.validUntil, body.priceCents] : status; };
  const vignette = (from, sort, more = '') => ask(`kind=VIGNETTE&from=${from}&sort=${sort}${more}`);
  assert.deepEqual(vignette('2027-03-10', 'MONTH'), ['2027-03-10', '2027-04-09', 1990]);
  assert.deepEqual(vignette('2027-01-31', 'MONTH'), ['2027-01-31', '2027-02-28', 1990]);
  assert.deepEqual(vignette('2027-03-10', 'WEEK'), ['2027-03-10', '2027-03-16', 1000]);
  assert.deepEqual(vignette('2027-03-10', 'WEEKEND'), ['2027-03-12', '2027-03-14', 660]);
  assert.deepEqual(vignette('2027-03-14', 'WEEKEND'), ['2027-03-14', '2027-03-14', 660]);
  assert.deepEqual(vignette('2027-03-10', 'DAY', '&startsAt=09:30'), ['2027-03-10', '2027-03-11', 530]);
  assert.deepEqual(vignette('2026-07-31', 'YEAR'), ['2026-07-31', '2027-07-30', undefined]);
  assert.equal(vignette('2027-03-10', 'WEEK', '&startsAt=09:30'), 400);
  const inspection = (result, car) => ask(`kind=INSPECTION&from=2027-03-10&result=${result}`, car);
  assert.deepEqual(inspection('PASSED', dated), ['2027-03-10', '2029-03-09', undefined]);
  assert.deepEqual(inspection('PASSED'), ['2027-03-10', '2028-03-09', undefined]);
  assert.deepEqual(inspection('NOT_YET_INSPECTED'), ['2027-03-10', '2030-03-09', undefined]);
  assert.equal(ask('kind=VIGNETTE&from=2027-03-10'), 400);
});

test('a paper keeps the details of its own kind, and its kind', () => {
  const call = as('made-up');
  const { carId } = call('POST', 'cars', { name: 'Family car' }).body;
  const days = { validFrom: '2027-03-10', validUntil: '2027-03-16' };
  const week = { kind: 'VIGNETTE', ...days, vignette: { sort: 'WEEK' } };
  const { paperId, vignette } = call('POST', `cars/${carId}/papers`, week).body;
  assert.deepEqual(vignette, { sort: 'WEEK' });
  assert.equal(call('POST', `cars/${carId}/papers`, { ...week, kind: 'TAX' }).status, 400);
  assert.equal(call('PUT', `cars/${carId}/papers/${paperId}`, { kind: 'TAX', ...days }).body.code, 'PAPER_KIND_IS_FIXED');
  assert.equal(call('POST', `cars/${carId}/papers`, { kind: 'INSPECTION', ...days, inspection: { result: 'FAILED' } }).body.code, 'FAILED_INSPECTION_ENDS_THE_SAME_DAY');
});
