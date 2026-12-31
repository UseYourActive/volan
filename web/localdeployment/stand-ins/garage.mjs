// Plays the cars, fills, papers, what ends next and expenses of the service garage for the client: enough to work on pages without starting it. It follows the contract
// api-management/used/garage-v1; whether the two really fit is tested with the real service (devtools, tools/local/cluster.mjs test).
import { randomUUID } from 'node:crypto';

/** Made up; the plates belong to no country. */
const NAMES = ['Family car', 'Old van for the garden and everything that does not fit in it', 'Trailer', 'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkwagens'];

const FUELS = ['PETROL', 'DIESEL', 'LPG', 'CNG', 'ELECTRIC'];
/** The trailer has only a name, like every car from before the other fields. */
const details = (i) => (i % 4 === 2
  ? { name: NAMES[(45 - i - 1) % NAMES.length] }
  : { name: NAMES[(45 - i - 1) % NAMES.length], plate: `TEST ${String(i + 1).padStart(3, '0')}`, make: 'Toyota', model: 'Corolla', year: 2015, fuel: FUELS[i % FUELS.length] });

/** What a person says about a car as the service keeps it, or null when it breaks the contract. */
function read(body) {
  const { name, plate = '', make = '', model = '', year, fuel } = JSON.parse(body);
  if (!name?.trim() || name.length > 60 || plate.length > 12 || make.length > 40 || model.length > 40) return null;
  if (year !== undefined && !(year >= 1900 && year <= new Date().getUTCFullYear() + 1)) return null;
  if (fuel !== undefined && !FUELS.includes(fuel)) return null;
  const said = { name, plate: plate.trim().toUpperCase(), make: make.trim(), model: model.trim(), year, fuel };
  return Object.fromEntries(Object.entries(said).filter(([, value]) => value));
}

const KINDS = ['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX'];
/** The day in Bulgaria now, where the service reads its calendar. */
const todayThere = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Sofia' }).format(new Date());
/** A day that many days from now, as the contract writes it. */
const day = (days) => new Date(Date.parse(todayThere()) + days * 86_400_000).toISOString().slice(0, 10);
const isDay = (text) => /^(19|[2-9]\d)\d\d-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);

/** Of the old vans: one paper has ended, one ends later, two kinds have none, and there are earlier ones. */
const somePapers = () => [
  { kind: 'INSURANCE', validFrom: day(-1005), validUntil: day(-641) },
  { kind: 'INSPECTION', validFrom: day(-733), validUntil: day(-369), priceCents: 3500 },
  { kind: 'INSURANCE', validFrom: day(-640), validUntil: day(-276), priceCents: 24000, note: 'Paid at once' },
  { kind: 'INSPECTION', validFrom: day(-368), validUntil: day(-3), priceCents: 4000 },
  { kind: 'INSURANCE', validFrom: day(-275), validUntil: day(90), priceCents: 25000, note: 'Paid in two parts' },
].map((said) => ({ paperId: randomUUID(), ...said }));

/** What a person says about a paper as the service keeps it, or the code it refuses it with. */
function readPaper(body) {
  const { kind, validFrom, validUntil, priceCents, note = '' } = JSON.parse(body);
  if (!KINDS.includes(kind) || !isDay(validFrom) || !isDay(validUntil) || note.length > 200) return 'INVALID_REQUEST';
  if (priceCents !== undefined && !(Number.isInteger(priceCents) && priceCents >= 0 && priceCents <= 10_000_000)) return 'INVALID_REQUEST';
  if (validUntil < validFrom) return 'PAPER_ENDS_BEFORE_IT_BEGINS';
  return { kind, validFrom, validUntil, ...(priceCents !== undefined && { priceCents }), ...(note.trim() && { note: note.trim() }) };
}

const between = (value, least, most) => Number.isInteger(value) && value >= least && value <= most;

/** Of the old vans: more than fit on a page, with every reason why a consumption is missing, and a second fuel. */
const someFills = (fuel) => {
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
const someExpenses = () => Array.from({ length: 28 }, (_, i) => 27 - i).map((ago) => {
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

/** Anna has more cars than fit on a page; the others start with none. */
export function garage() {
  const all = Array.from({ length: 45 }, (_, i) => make('anna', details(i), new Date(Date.UTC(2026, 0, i + 1)).toISOString()));
  for (const { car, papers, fills, expenses } of all) if (car.name === NAMES[1]) {
    papers.push(...somePapers());
    fills.push(...someFills(car.fuel));
    expenses.push(...someExpenses());
  }
  const keys = new Map();

  function make(owner, said, createdAt = new Date().toISOString()) {
    return { owner, car: { carId: randomUUID(), ...said, createdAt }, papers: [], fills: [], expenses: [] };
  }
  const problem = (status, code) => ({ status, type: 'application/problem+json', body: { title: 'Refused', status, code, detail: 'A text nobody should see', requestId: randomUUID() } });
  const ok = (body, status = 200) => ({ status, type: 'application/json', body });

  /** The current papers of all cars in use, what ends first on top, and for each car the kinds without any paper. */
  function deadlinesOf(mine) {
    const papers = mine.flatMap(({ car, papers: his }) => KINDS.flatMap((kind) => {
      const ofKind = his.filter((p) => p.kind === kind);
      if (!ofKind.length) return [];
      const { paperId, validUntil } = ofKind.reduce((last, p) => (p.validUntil >= last.validUntil ? p : last));
      return [{ carId: car.carId, carName: car.name, paperId, kind, validUntil, daysLeft: Math.round((Date.parse(validUntil) - Date.parse(todayThere())) / 86_400_000) }];
    }));
    return {
      papers: papers.sort((a, b) => a.validUntil.localeCompare(b.validUntil)).slice(0, 100),
      cars: mine.map(({ car, papers: his }) => ({ carId: car.carId, name: car.name, missing: KINDS.filter((kind) => !his.some((p) => p.kind === kind)) })).reverse(),
    };
  }

  /** The papers of one car. In `papers` they stand in the order they were added. */
  function papersOf({ car, papers }, paperId, { method, url, headers, body }) {
    const sorted = papers.map((paper, i) => ({ paper, place: `${paper.validUntil}_${String(i + 1).padStart(6, '0')}` })).sort((a, b) => (a.place < b.place ? 1 : -1));
    const shown = (paper) => ({ ...paper, current: sorted.find((p) => p.paper.kind === paper.kind)?.paper.paperId === paper.paperId });
    if (method === 'GET' && !paperId) {
      const after = url.searchParams.get('after');
      const size = Number(url.searchParams.get('size') ?? 20);
      const rest = sorted.filter((p) => !after || p.place < after);
      return ok({ papers: rest.slice(0, size).map((p) => shown(p.paper)), ...(rest.length > size && { nextAfter: rest[size - 1].place }) });
    }
    if (!(paperId ? ['PUT', 'DELETE'] : ['POST']).includes(method)) return problem(405, 'HTTP_405');
    const said = method === 'DELETE' ? undefined : readPaper(body);
    if (said === 'INVALID_REQUEST' || (method === 'POST' && !headers['idempotency-key'])) return problem(400, 'INVALID_REQUEST');
    const at = papers.findIndex((p) => p.paperId === paperId);
    if (paperId && at < 0) return problem(404, 'PAPER_NOT_FOUND');
    const key = `${car.carId} ${headers['idempotency-key']}`;
    const before = method === 'POST' && keys.get(key);
    if (before) return JSON.stringify(said) === before.said ? ok(shown(before.paper), 201) : problem(409, 'IDEMPOTENCY_KEY_REUSED');
    if (car.archivedAt) return problem(409, 'CAR_ARCHIVED');
    if (typeof said === 'string') return problem(422, said);
    if (method === 'DELETE') papers.splice(at, 1);
    if (method === 'DELETE') return { status: 204, body: undefined };
    const paper = { paperId: paperId ?? randomUUID(), ...said };
    if (paperId) papers[at] = paper;
    else {
      papers.push(paper);
      keys.set(key, { paper, said: JSON.stringify(said) });
    }
    // Asked again, because which one is current can have changed
    const now = papers.filter((p) => p.kind === paper.kind).reduce((last, p) => (p.validUntil >= last.validUntil ? p : last));
    return ok({ ...paper, current: now === paper }, method === 'POST' ? 201 : 200);
  }

  /** The fills of one car. In `fills` they stand in the order they were added. */
  function fillsOf({ car, fills }, fillId, { method, url, headers, body }) {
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

  /** The expenses of one car. In `expenses` they stand in the order they were added. */
  function expensesOf({ car, expenses }, expenseId, { method, url, headers, body }) {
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

  /** @param {{ method: string, url: URL, headers: object, body: string }} call */
  return ({ method, url, headers, body }) => {
    let who;
    try { who = JSON.parse(Buffer.from(/^Bearer [^.]+\.([^.]+)\./.exec(headers.authorization)[1], 'base64url')); } catch { return problem(401, 'NOT_SIGNED_IN'); }
    if (!who.realm_access?.roles.includes('member')) return problem(403, 'NOT_ALLOWED');
    const ofPapers = /^\/garage\/v1\/cars\/([^/]+)\/papers(?:\/([^/]+))?$/.exec(url.pathname);
    if (ofPapers) {
      const mine = all.find((c) => c.owner === who.sub && c.car.carId === ofPapers[1]);
      return mine ? papersOf(mine, ofPapers[2], { method, url, headers, body }) : problem(404, 'CAR_NOT_FOUND');
    }
    const ofFills = /^\/garage\/v1\/cars\/([^/]+)\/fills(?:\/([^/]+))?$/.exec(url.pathname);
    if (ofFills) {
      const mine = all.find((c) => c.owner === who.sub && c.car.carId === ofFills[1]);
      return mine ? fillsOf(mine, ofFills[2], { method, url, headers, body }) : problem(404, 'CAR_NOT_FOUND');
    }
    const ofExpenses = /^\/garage\/v1\/cars\/([^/]+)\/expenses(?:\/([^/]+))?$/.exec(url.pathname);
    if (ofExpenses) {
      const mine = all.find((c) => c.owner === who.sub && c.car.carId === ofExpenses[1]);
      return mine ? expensesOf(mine, ofExpenses[2], { method, url, headers, body }) : problem(404, 'CAR_NOT_FOUND');
    }
    const archive = /^\/garage\/v1\/cars\/([^/]+)\/archive$/.exec(url.pathname);
    if (archive) {
      if (!['PUT', 'DELETE'].includes(method)) return problem(405, 'HTTP_405');
      const mine = all.find((c) => c.owner === who.sub && c.car.carId === archive[1]);
      if (!mine) return problem(404, 'CAR_NOT_FOUND');
      const { archivedAt = new Date().toISOString(), ...inUse } = mine.car;
      mine.car = method === 'PUT' ? { ...inUse, archivedAt } : inUse;
      return method === 'PUT' ? ok(mine.car) : { status: 204, body: undefined };
    }
    const one = /^\/garage\/v1\/cars\/([^/]+)$/.exec(url.pathname);
    if (one) {
      const mine = all.find((c) => c.owner === who.sub && c.car.carId === one[1]);
      if (!['GET', 'PUT'].includes(method)) return problem(405, 'HTTP_405');
      const said = method === 'PUT' ? read(body) : undefined;
      if (said === null) return problem(400, 'INVALID_REQUEST');
      if (!mine) return problem(404, 'CAR_NOT_FOUND');
      if (said && mine.car.archivedAt) return problem(409, 'CAR_ARCHIVED');
      if (said) mine.car = { carId: mine.car.carId, ...said, createdAt: mine.car.createdAt };
      return ok(mine.car);
    }
    if (url.pathname === '/garage/v1/deadlines') {
      if (method !== 'GET') return problem(405, 'HTTP_405');
      return ok(deadlinesOf(all.filter((c) => c.owner === who.sub && !c.car.archivedAt)));
    }
    if (url.pathname !== '/garage/v1/cars') return problem(404, 'HTTP_404');
    if (method === 'GET') {
      const after = Number(url.searchParams.get('after') ?? all.length + 1);
      const size = Number(url.searchParams.get('size') ?? 20);
      const archived = url.searchParams.get('archived') === 'true';
      const mine = all.map((one, i) => ({ ...one, number: i + 1 })).filter((c) => c.owner === who.sub && !!c.car.archivedAt === archived && c.number < after).reverse();
      const page = mine.slice(0, size);
      return ok({ cars: page.map((c) => c.car), ...(mine.length > size ? { nextAfter: page.at(-1).number } : {}) });
    }
    if (method !== 'POST') return problem(405, 'HTTP_405');
    const said = read(body);
    if (!headers['idempotency-key'] || !said) return problem(400, 'INVALID_REQUEST');
    const added = make(who.sub, said);
    const key = `${who.sub} ${headers['idempotency-key']}`;
    const before = keys.get(key);
    if (before) return JSON.stringify({ ...before, carId: '', createdAt: '' }) === JSON.stringify({ ...added.car, carId: '', createdAt: '' }) ? ok(before, 201) : problem(409, 'IDEMPOTENCY_KEY_REUSED');
    all.push(added);
    keys.set(key, added.car);
    return ok(added.car, 201);
  };
}
