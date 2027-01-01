import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { routesOf } from '../design/report.mjs';
import { judge, middle, numbersOf, summary } from './judge.mjs';
import { NUMBERS, PAGES } from './limits.mjs';
import { FLAGS } from './measure.mjs';

const limits = { scripts: 195_000, largest: 4000, blocking: 200, shift: 0.1 };
const cars = { name: 'the cars', limits };
const good = { scripts: 177_000, largest: 3300, blocking: 40, shift: 0 };

test('below and exactly at the limits nothing is refused', () => {
  for (const load of [good, limits]) {
    const { refusals, warnings } = judge({ 'the cars': load }, [cars]);
    assert.deepEqual([refusals, warnings], [[], []]);
  }
});

test('above a limit the page and the number are named', () => {
  assert.deepEqual(judge({ 'the cars': { ...good, scripts: 477_000 } }, [cars]).refusals, ['the cars: All scripts is 477.0 kB, the limit is 195.0 kB']);
  assert.deepEqual(judge({ 'the cars': { scripts: 195_001, largest: 4001, blocking: 201, shift: 0.11 } }, [cars]).refusals.length, 4);
});

test('a limit that only warns refuses nothing, and says so', () => {
  const judged = judge({ 'the cars': { ...good, shift: 0.2 } }, [{ ...cars, onlyWarns: ['shift'] }]);
  assert.deepEqual(judged.refusals, []);
  assert.deepEqual(judged.warnings, ['the cars: Shift of the layout is 0.200, the limit is 0.100']);
  assert.match(summary(judged), /\*\*0\.200 \(warns above 0\.100\)\*\*/);
});

test('a missing number is refused, also where the limit only warns', () => {
  for (const value of [undefined, null, NaN]) {
    const { refusals } = judge({ 'the cars': { ...good, shift: value } }, [{ ...cars, onlyWarns: ['shift'] }]);
    assert.deepEqual(refusals, ['the cars: Shift of the layout is missing, Lighthouse did not measure it']);
  }
});

test('a page that was not reached is refused', () => {
  assert.deepEqual(judge({ 'the cars': { missed: '/app/ was shown instead of /app/cars' } }, [cars]).refusals, ['the cars was not reached: /app/ was shown instead of /app/cars']);
  assert.deepEqual(judge({}, [cars]).refusals, ['the cars was not reached: nobody measured it']);
});

test('only a page that is still being built may be left out, and the summary says it', () => {
  const judged = judge({}, [{ ...cars, comesWith: '#1' }]);
  assert.deepEqual(judged.refusals, []);
  assert.match(summary(judged), /\| the cars \| not a page yet, it comes with #1 \|/);
});

test('a page without one of its limits is a mistake in the file', () => {
  assert.throws(() => judge({ 'the cars': good }, [{ name: 'the cars', limits: { ...limits, shift: undefined } }]), /has no limit for: Shift/);
});

test('the middle value counts, and one bad load spoils the page', () => {
  const at = (blocking) => ({ ...good, blocking });
  assert.equal(middle([at(1000), at(9), at(40)]).blocking, 40);
  assert.equal(middle([at(1), at(undefined), at(3)]).blocking, undefined);
  assert.deepEqual(middle([at(1), { missed: 'the page for signing in was shown' }, at(3)]), { missed: 'the page for signing in was shown' });
  assert.equal(middle([]).scripts, undefined);
});

test('the numbers come from the result of Lighthouse', () => {
  const audits = {
    'network-requests': { details: { items: [{ resourceType: 'Script', transferSize: 170 }, { resourceType: 'Font', transferSize: 40 }, { resourceType: 'Script', transferSize: 0 }, { resourceType: 'Script', transferSize: 5 }] } },
    'largest-contentful-paint': { numericValue: 3000 }, 'total-blocking-time': { numericValue: 0 }, 'cumulative-layout-shift': { numericValue: null },
  };
  assert.deepEqual(numbersOf({ audits }), { scripts: 175, largest: 3000, blocking: 0, shift: undefined });
  assert.deepEqual(numbersOf({ audits: {} }), { scripts: undefined, largest: undefined, blocking: undefined, shift: undefined });
});

test('the summary names each page with its four numbers and their limits', () => {
  assert.match(summary(judge({ 'the cars': good }, [cars])), /\| the cars \| 177\.0 kB \(limit 195\.0 kB\) \| 3\.30 s \(limit 4\.00 s\) \| 40 ms \(limit 200 ms\) \| 0\.000 \(limit 0\.100\) \|/);
});

test('every page has all limits, and its route exists unless it is still being built', () => {
  const routes = routesOf(readFileSync(new URL('../../src/app/app.routes.ts', import.meta.url), 'utf8'));
  for (const page of PAGES) {
    assert.deepEqual(Object.keys(page.limits), Object.keys(NUMBERS), page.name);
    assert.ok(page.comesWith || routes.includes(page.route), `${page.name}: ${page.route} is no route`);
    for (const key of page.onlyWarns ?? []) assert.ok(Object.hasOwn(NUMBERS, key), `${page.name}: ${key}`);
  }
});

test('one short task while Lighthouse waits for quiet does not cost the blocking time', () => {
  const window = 5000; // what Lighthouse needs without a long task, REQUIRED_QUIET_WINDOW in its computed/metrics/interactive.js
  const task = 100;
  assert.ok(FLAGS.cpuQuietThresholdMs >= 2 * window + task);
});
