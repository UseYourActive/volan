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

test('a part that is not paid is a deadline of its own, and a tax with parts has only those', () => {
  const call = as('made-up');
  const { carId } = call('POST', 'cars', { name: 'Family car' }).body;
  const payments = [{ dueOn: inDays(-5), paid: true }, { dueOn: inDays(5), paid: false }];
  const dates = { validFrom: inDays(-100), validUntil: inDays(60) };
  call('POST', `cars/${carId}/papers`, { kind: 'INSURANCE', ...dates, insurance: { payments } });
  call('POST', `cars/${carId}/papers`, { kind: 'TAX', ...dates, tax: { year: 2026, payments: [{ dueOn: inDays(9), paid: false }] } });
  const { papers } = call('GET', 'deadlines').body;
  assert.deepEqual(papers.map((p) => [p.kind, p.reason, p.daysLeft]), [['INSURANCE', 'PAYMENT', 5], ['TAX', 'PAYMENT', 9], ['INSURANCE', 'END', 60]]);
});

test('reminders: from 30 days before a deadline to 30 days after it, until each is seen or its deadline is gone', () => {
  const service = garage();
  const call = as('made-up', service);
  assert.deepEqual(call('GET', 'reminders').body, { reminders: [] });
  const { carId } = call('POST', 'cars', { name: 'Family car' }).body;
  const add = (kind, days, more = {}) => call('POST', `cars/${carId}/papers`, { kind, validFrom: '2020-01-01', validUntil: inDays(days), ...more }).body.paperId;
  const open = () => call('GET', 'reminders').body.reminders;
  const shown = () => open().map((r) => [r.kind, r.reason, r.daysLeft]);
  add('VIGNETTE', 31);
  add('INSPECTION', -31);
  const insurance = add('INSURANCE', 30, { insurance: { payments: [{ dueOn: inDays(-30), paid: false }] } });
  add('TAX', 1);
  assert.deepEqual(shown(), [['INSURANCE', 'PAYMENT', -30], ['TAX', 'END', 1], ['INSURANCE', 'END', 30]]);
  assert.deepEqual(open(), open(), 'the same ones when they are asked for again');

  const seen = `reminders/${open()[1].reminderId}/seen`;
  assert.equal(as('ben', service)('PUT', seen).body.code, 'REMINDER_NOT_FOUND');
  assert.equal(call('PUT', seen).status, 204);
  assert.equal(call('PUT', seen).status, 204, 'again');
  assert.deepEqual(shown(), [['INSURANCE', 'PAYMENT', -30], ['INSURANCE', 'END', 30]]);
  call('PUT', `cars/${carId}/papers/${insurance}/payments/${inDays(-30)}`, { paid: true });
  assert.deepEqual(shown(), [['INSURANCE', 'END', 30]]);
  add('INSURANCE', 300);
  assert.deepEqual(shown(), []);
  assert.equal(call('GET', seen).status, 405);
  assert.equal(call('POST', 'reminders', {}).status, 405);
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

test('the parts of an insurance and a tax have the days of their rule', () => {
  const call = as('made-up');
  const { carId } = call('POST', 'cars', { name: 'Family car' }).body;
  const ask = (query) => call('GET', `cars/${carId}/paper-proposal?${query}`);
  const days = (query) => { const { validFrom, validUntil, payments } = ask(query).body; return [validFrom, validUntil, payments]; };
  assert.deepEqual(days('kind=INSURANCE&from=2027-04-01&parts=4'), ['2027-04-01', '2028-03-31', ['2027-04-01', '2027-07-01', '2027-10-01', '2028-01-01']]);
  assert.deepEqual(days('kind=INSURANCE&from=2027-08-31&parts=2')[2], ['2027-08-31', '2028-02-29']);
  assert.deepEqual(days('kind=TAX&from=2027-05-05&parts=2'), ['2027-01-01', '2027-10-31', ['2027-06-30', '2027-10-31']]);
  const [past, coming] = ['2020', '9000'].map((year) => ask(`kind=TAX&from=${year}-01-01`).body);
  assert.deepEqual([past.payments, past.discountUntil], [['2020-06-30'], undefined]);
  assert.deepEqual([coming.payments, coming.discountUntil, coming.discountPercent], [['9000-04-30'], '9000-04-30', 5]);
  for (const query of ['kind=INSURANCE&from=2027-04-01&parts=3', 'kind=TAX&from=2027-04-01&parts=4', 'kind=INSPECTION&from=2027-04-01&result=PASSED&parts=1']) assert.equal(ask(query).status, 400, query);
  assert.ok(call('GET', 'insurers').body.insurers.includes('Бул Инс'));
});

test('one part of a paper is marked as paid and taken back', () => {
  const call = as('made-up');
  const { carId } = call('POST', 'cars', { name: 'Family car' }).body;
  const said = (payments) => ({ kind: 'INSURANCE', validFrom: '2027-04-01', validUntil: '2028-03-31', insurance: { payments } });
  const payments = ['2027-04-01', '2027-10-01'].map((dueOn) => ({ dueOn, paid: false }));
  const { paperId } = call('POST', `cars/${carId}/papers`, said(payments)).body;
  const mark = (dueOn, paid) => call('PUT', `cars/${carId}/papers/${paperId}/payments/${dueOn}`, { paid });
  assert.deepEqual(mark('2027-10-01', true).body.insurance.payments.map((p) => p.paid), [false, true]);
  assert.deepEqual(mark('2027-10-01', false).body.insurance.payments.map((p) => p.paid), [false, false]);
  assert.equal(mark('2027-10-02', true).body.code, 'PAYMENT_NOT_FOUND');
  assert.equal(call('PUT', `cars/${carId}/papers/unknown/payments/2027-10-01`, { paid: true }).body.code, 'PAPER_NOT_FOUND');
  assert.equal(call('POST', `cars/${carId}/papers`, said([...payments].reverse())).status, 400);
  assert.equal(call('POST', `cars/${carId}/papers`, said([{ dueOn: '2028-04-01', paid: false }])).body.code, 'PAYMENT_OUTSIDE_THE_PAPER');
  call('PUT', `cars/${carId}/archive`);
  assert.equal(mark('2027-10-01', true).body.code, 'CAR_ARCHIVED');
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

test('a car is saved with the keys and names of the lists', () => {
  const call = as('made-up');
  const { makes } = call('GET', 'makes').body;
  assert.ok(makes.length > 3);
  for (const { key } of makes) assert.ok(call('GET', `makes/${key}/models`).body.models.length > 0, key);
  assert.equal(call('GET', 'makes/opell/models').body.code, 'MAKE_NOT_FOUND');
  assert.equal(call('POST', 'makes', {}).status, 405);

  const octavia = { makeKey: 'skoda', make: 'Škoda', modelKey: 'octavia', model: 'Octavia' };
  for (const said of [{ makeKey: 'skoda', make: 'Audi', modelKey: 'octavia' }, { make: 'skoda', model: 'OCTAVIA' }]) {
    const { status, body: { carId, createdAt, ...car } } = call('POST', 'cars', { name: 'Old van', ...said });
    assert.equal(status, 201);
    assert.ok(createdAt);
    assert.deepEqual(car, { name: 'Old van', ...octavia, access: 'OWNER' });
    const { body: { carId: same, createdAt: then, ...emptied } } = call('PUT', `cars/${carId}`, { name: 'Old van' });
    assert.deepEqual([same, then, emptied], [carId, createdAt, { name: 'Old van', access: 'OWNER' }]);
  }
});

test('what is not in the lists is refused, after a foreign or archived car', () => {
  const service = garage();
  const call = as('made-up', service);
  const { carId } = call('POST', 'cars', { name: 'Old van' }).body;
  const refused = [
    [{ makeKey: 'opell' }, 'MAKE_NOT_IN_LIST'], [{ make: 'Toyotta' }, 'MAKE_NOT_IN_LIST'],
    [{ makeKey: 'audi', modelKey: 'golf' }, 'MODEL_NOT_OF_MAKE'], [{ make: 'audi', model: 'golf' }, 'MODEL_NOT_OF_MAKE'], [{ model: 'golf' }, 'MODEL_NOT_OF_MAKE'],
  ];
  for (const [said, code] of refused) for (const [method, path] of [['POST', 'cars'], ['PUT', `cars/${carId}`]]) {
    const { status, body } = call(method, path, { name: 'Old van', ...said });
    assert.deepEqual([status, body.code], [422, code], JSON.stringify(said));
  }
  assert.equal(call('GET', 'cars').body.cars.length, 1);
  assert.equal(call('POST', 'cars', { name: 'Old van', make: 'm'.repeat(41) }).status, 400);
  assert.equal(as('ben', service)('PUT', `cars/${carId}`, { name: 'Old van', make: 'Toyotta' }).status, 404);
  call('PUT', `cars/${carId}/archive`);
  assert.equal(call('PUT', `cars/${carId}`, { name: 'Old van', make: 'Toyotta' }).body.code, 'CAR_ARCHIVED');
});

test('a make from before the lists stays until it is replaced', () => {
  const call = as('anna');
  const { carId, ...car } = call('GET', 'cars?size=100').body.cars.at(-1);
  assert.equal(car.make, 'Toyotta');
  assert.equal(car.makeKey, undefined);
  const change = (said) => call('PUT', `cars/${carId}`, { name: 'Old van', ...said });
  assert.equal(change({ plate: 'TEST 999', make: 'Toyotta' }).body.make, 'Toyotta');
  assert.equal(change({ make: 'Toyottta' }).status, 422);
  assert.equal(change({ make: 'Toyota' }).body.makeKey, 'toyota');
  assert.equal(change({ make: 'Toyotta' }).status, 422);
});
