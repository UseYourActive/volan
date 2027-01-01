import { randomUUID } from 'node:crypto';
import { between, day, isDay, ok, problem, todayThere } from './common.mjs';

/** By the contract: which kinds are the service history. */
const HISTORY = ['MAINTENANCE', 'REPAIR', 'TYRES'];

const EXPENSE_KINDS = [...HISTORY, 'PARKING', 'TOLL', 'WASH', 'FINE', 'OTHER'];

const SAID = [
  { kind: 'MAINTENANCE', title: 'Oil and filters', totalCents: 18_000, workshop: 'Example Garage', note: 'The brakes are next' },
  { kind: 'PARKING', title: 'Parking in the centre', totalCents: 200 },
  { kind: 'TYRES', title: 'Winter tyres fitted', totalCents: 4800, workshop: 'Example Tyres' },
  { kind: 'REPAIR', title: 'New "front" <b>brakes</b>', totalCents: 24_000, workshop: 'Example Garage' },
  { kind: 'WASH', title: 'Wash, inside and outside', totalCents: 2000 },
  { kind: 'REPAIR', title: 'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkwagenanhaengerkupplungsschraubenschluessel', totalCents: 123_456, workshop: 'Example Garage for vans, trailers and everything else that has wheels', note: 'Look at the coupling next time.\nThe old screws are in the glove box.' },
  { kind: 'TOLL', title: 'Bridge over the Danube', totalCents: 600 },
];

/** Of the old vans: more than fit on a page, oldest first, with every kind of line. */
export const someExpenses = () => Array.from({ length: 28 }, (_, i) => 27 - i).map((ago) => {
  const said = SAID[ago % SAID.length];
  return { expenseId: randomUUID(), spentOn: day(-9 * ago - 4), ...said, ...(HISTORY.includes(said.kind) && { odometerKm: 83_250 - 390 * ago }) };
});

/** What a person says about an expense as the service keeps it, or null when it breaks the contract. */
function readExpense(body) {
  const { kind, spentOn, totalCents, title = '', odometerKm, workshop = '', note = '' } = JSON.parse(body);
  if (!EXPENSE_KINDS.includes(kind) || !isDay(spentOn) || spentOn > todayThere() || !between(totalCents, 0, 100_000_000)) return null;
  if (!title.trim() || title.length > 100 || workshop.length > 80 || note.length > 1000 || /\p{Cc}/u.test(title + workshop) || /[^\P{Cc}\t\n\r]/u.test(note)) return null;
  if (odometerKm !== undefined && !between(odometerKm, 0, 2_000_000)) return null;
  return { kind, spentOn, totalCents, title: title.trim(), odometerKm, workshop: workshop.trim() || undefined, note: note.trim() || undefined };
}

/** The expenses of one car. In `expenses` they stand in the order they were added. */
export function expensesOf({ car, expenses }, expenseId, { method, url, headers, body }, keys) {
  if (method === 'GET' && !expenseId) {
    const after = url.searchParams.get('after');
    const size = Number(url.searchParams.get('size') ?? 20);
    const placed = expenses.map((expense, i) => ({ expense, place: `${expense.spentOn}_${String(i + 1).padStart(6, '0')}` })).sort((a, b) => (a.place < b.place ? 1 : -1));
    const rest = placed.filter((p) => (!after || p.place < after) && (url.searchParams.get('history') !== 'true' || HISTORY.includes(p.expense.kind)));
    return ok({ expenses: rest.slice(0, size).map((p) => p.expense), ...(rest.length > size && { nextAfter: rest[size - 1].place }) });
  }
  if (!(expenseId ? ['PUT', 'DELETE'] : ['POST']).includes(method)) return problem(405, 'HTTP_405');
  const said = method === 'DELETE' ? undefined : readExpense(body);
  if (said === null || (method === 'POST' && !headers['idempotency-key'])) return problem(400, 'INVALID_REQUEST');
  const at = expenses.findIndex((e) => e.expenseId === expenseId);
  if (expenseId && at < 0) return problem(404, 'EXPENSE_NOT_FOUND');
  const key = `${car.carId} expense ${headers['idempotency-key']}`;
  const before = method === 'POST' && keys.get(key);
  if (before) return JSON.stringify(said) === before.said ? ok(before.expense, 201) : problem(409, 'IDEMPOTENCY_KEY_REUSED');
  if (car.archivedAt) return problem(409, 'CAR_ARCHIVED');
  if (method === 'DELETE') {
    expenses.splice(at, 1);
    return { status: 204, body: undefined };
  }
  const expense = { expenseId: expenseId ?? randomUUID(), ...said };
  if (expenseId) expenses[at] = expense;
  else {
    expenses.push(expense);
    keys.set(key, { expense, said: JSON.stringify(said) });
  }
  return ok(expense, method === 'POST' ? 201 : 200);
}
