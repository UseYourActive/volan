import { randomUUID } from 'node:crypto';
import { FUELS } from './cars.mjs';
import { between, day, isDay, ok, problem, todayThere } from './common.mjs';

/** Of the old vans: more than fit on a page, with every reason why a consumption is missing, and a second fuel. */
export const someFills = (fuel) => {
  const all = Array.from({ length: 26 }, (_, i) => ({ filledOn: day(-14 * (26 - i)), odometerKm: 70_000 + 530 * i, fuel, amountMilli: 31_000 + 370 * (i % 7), totalCents: 4250 + 51 * (i % 7), full: i % 6 !== 4, missedBefore: i === 21 }));
  all[24] = { ...all[24], filledOn: all[23].filledOn, odometerKm: all[23].odometerKm, full: true };
  if (fuel !== 'ELECTRIC') all[20] = { ...all[20], fuel: fuel === 'PETROL' ? 'LPG' : 'PETROL' };
  return all.map((said) => ({ fillId: randomUUID(), ...said }));
};

/** What a person says about a fill as the service keeps it, or the code it refuses it with. */
function readFill(body, car) {
  const { filledOn, odometerKm, fuel = car.fuel, amountMilli, totalCents, full, missedBefore = false } = JSON.parse(body);
  if (!isDay(filledOn) || filledOn > todayThere() || !between(odometerKm, 0, 2_000_000) || !between(amountMilli, 1, 1_000_000) || !between(totalCents, 0, 10_000_000)) return 'INVALID_REQUEST';
  if (typeof full !== 'boolean' || typeof missedBefore !== 'boolean' || (fuel !== undefined && !FUELS.includes(fuel))) return 'INVALID_REQUEST';
  return fuel ? { filledOn, odometerKm, fuel, amountMilli, totalCents, full, missedBefore } : 'FUEL_MISSING';
}

/** The fills, oldest first, each with its place and with its consumption when there is one: from one full tank to the next of the same fuel. */
function measured(fills) {
  const since = {};
  return fills.map((fill, i) => ({ fill, at: [fill.filledOn, fill.odometerKm, i + 1] })).sort((a, b) => a.at[0].localeCompare(b.at[0]) || a.at[1] - b.at[1] || a.at[2] - b.at[2]).map(({ fill, at }) => {
    const before = since[fill.fuel] ?? { complete: false, amount: 0 };
    const now = { ...before, complete: before.complete && !fill.missedBefore, amount: before.amount + fill.amountMilli };
    const km = fill.odometerKm - now.start;
    since[fill.fuel] = fill.full ? { complete: true, amount: 0, start: fill.odometerKm } : now;
    return { at, fill: { ...fill, ...(fill.full && now.complete && km > 0 && { consumptionPer100Km: Math.round((now.amount * 100) / km) }) } };
  });
}

/** The fills of one car. In `fills` they stand in the order they were added. */
export function fillsOf({ car, fills }, fillId, { method, url, headers, body }, keys) {
  const shown = (id) => measured(fills).find(({ fill }) => fill.fillId === id).fill;
  if (method === 'GET' && !fillId) {
    const after = url.searchParams.get('after');
    const size = Number(url.searchParams.get('size') ?? 20);
    const sorted = measured(fills).reverse();
    const rest = sorted.slice(after ? sorted.findIndex(({ at }) => at.join('_') === after) + 1 : 0);
    return ok({ fills: rest.slice(0, size).map(({ fill }) => fill), ...(rest.length > size && { nextAfter: rest[size - 1].at.join('_') }) });
  }
  if (!(fillId ? ['PUT', 'DELETE'] : ['POST']).includes(method)) return problem(405, 'HTTP_405');
  const said = method === 'DELETE' ? undefined : readFill(body, car);
  if (said === 'INVALID_REQUEST' || (method === 'POST' && !headers['idempotency-key'])) return problem(400, 'INVALID_REQUEST');
  const at = fills.findIndex((f) => f.fillId === fillId);
  if (fillId && at < 0) return problem(404, 'FILL_NOT_FOUND');
  const key = `${car.carId} fill ${headers['idempotency-key']}`;
  const before = method === 'POST' && keys.get(key);
  if (before) return JSON.stringify(said) === before.said ? ok(shown(before.fillId), 201) : problem(409, 'IDEMPOTENCY_KEY_REUSED');
  if (car.archivedAt) return problem(409, 'CAR_ARCHIVED');
  if (typeof said === 'string') return problem(422, said);
  if (method === 'DELETE') fills.splice(at, 1);
  if (method === 'DELETE') return { status: 204, body: undefined };
  const others = fills.filter((f) => f.fillId !== fillId);
  if (others.some((f) => (f.filledOn < said.filledOn && f.odometerKm > said.odometerKm) || (f.filledOn > said.filledOn && f.odometerKm < said.odometerKm))) return problem(422, 'ODOMETER_DOES_NOT_FIT');
  const fill = { fillId: fillId ?? randomUUID(), ...said };
  if (fillId) fills[at] = fill;
  else {
    fills.push(fill);
    keys.set(key, { fillId: fill.fillId, said: JSON.stringify(said) });
  }
  return ok(shown(fill.fillId), method === 'POST' ? 201 : 200);
}
