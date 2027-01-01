// Plays the cars, makes and models, fills, papers, their parts and proposals, insurers, what ends next, the reminders of it, expenses and costs of the service garage for the client: enough to work on pages without starting it. It follows the contract
// api-management/used/garage-v1; whether the two really fit is tested with the real service (devtools, tools/local/cluster.mjs test).
import { randomUUID } from 'node:crypto';
import { details, NAMES, readCar } from './garage/cars.mjs';
import { ok, problem } from './garage/common.mjs';
import { costsOf } from './garage/costs.mjs';
import { deadlinesOf } from './garage/deadlines.mjs';
import { expensesOf, someExpenses } from './garage/expenses.mjs';
import { fillsOf, someFills } from './garage/fills.mjs';
import { fromLists, makesOf } from './garage/makes.mjs';
import { papersOf, somePapers } from './garage/papers.mjs';
import { insurersOf, proposalOf } from './garage/proposals.mjs';
import { reminders } from './garage/reminders.mjs';

/** What stands below /cars/{carId}/. Every feature has its own file in garage/. */
const OF_CAR = { papers: papersOf, 'paper-proposal': proposalOf, fills: fillsOf, expenses: expensesOf, costs: costsOf };

/** Anna has more cars than fit on a page; the others start with none. */
export function garage() {
  const all = Array.from({ length: 45 }, (_, i) => make('anna', details(i), new Date(Date.UTC(2026, 0, i + 1)).toISOString()));
  for (const { car, papers, fills, expenses } of all) if (car.name === NAMES[1]) {
    papers.push(...somePapers());
    fills.push(...someFills(car.fuel));
    expenses.push(...someExpenses());
  }
  const keys = new Map();
  const remindersOf = reminders();

  function make(owner, said, createdAt = new Date().toISOString()) {
    return { owner, car: { carId: randomUUID(), ...said, createdAt, access: 'OWNER' }, papers: [], fills: [], expenses: [] };
  }

  const inUseOf = (owner) => all.filter((c) => c.owner === owner && !c.car.archivedAt);

  /** @param {{ method: string, url: URL, headers: object, body: string }} call */
  return ({ method, url, headers, body }) => {
    let who;
    try { who = JSON.parse(Buffer.from(/^Bearer [^.]+\.([^.]+)\./.exec(headers.authorization)[1], 'base64url')); } catch { return problem(401, 'NOT_SIGNED_IN'); }
    if (!who.realm_access?.roles.includes('member')) return problem(403, 'NOT_ALLOWED');
    const [, carId, part, id, dueOn] = /^\/garage\/v1\/cars\/([^/]+)\/(papers)\/([^/]+)\/payments\/([^/]+)$/.exec(url.pathname)
      ?? /^\/garage\/v1\/cars\/([^/]+)\/([^/]+)(?:\/([^/]+))?$/.exec(url.pathname) ?? [];
    if (Object.hasOwn(OF_CAR, part ?? '')) {
      const mine = all.find((c) => c.owner === who.sub && c.car.carId === carId);
      return mine ? OF_CAR[part](mine, id, { method, url, headers, body }, keys, dueOn) : problem(404, 'CAR_NOT_FOUND');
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
      const said = method === 'PUT' ? readCar(body) : undefined;
      if (said === null) return problem(400, 'INVALID_REQUEST');
      if (!mine) return problem(404, 'CAR_NOT_FOUND');
      if (said && mine.car.archivedAt) return problem(409, 'CAR_ARCHIVED');
      const listed = said && fromLists(said, mine.car);
      if (listed?.refused) return problem(422, listed.refused);
      if (said) mine.car = { carId: mine.car.carId, ...listed.said, createdAt: mine.car.createdAt, access: 'OWNER' };
      return ok(mine.car);
    }
    if (url.pathname === '/garage/v1/deadlines') {
      if (method !== 'GET') return problem(405, 'HTTP_405');
      return ok(deadlinesOf(inUseOf(who.sub)));
    }
    const reminded = remindersOf(method, url.pathname, who.sub, inUseOf(who.sub));
    if (reminded) return reminded;
    if (url.pathname === '/garage/v1/insurers') return insurersOf(method);
    const makes = makesOf(method, url.pathname);
    if (makes) return makes;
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
    const said = readCar(body);
    if (!headers['idempotency-key'] || !said) return problem(400, 'INVALID_REQUEST');
    const listed = fromLists(said);
    if (listed.refused) return problem(422, listed.refused);
    const added = make(who.sub, listed.said);
    const key = `${who.sub} ${headers['idempotency-key']}`;
    const before = keys.get(key);
    if (before) return JSON.stringify({ ...before, carId: '', createdAt: '' }) === JSON.stringify({ ...added.car, carId: '', createdAt: '' }) ? ok(before, 201) : problem(409, 'IDEMPOTENCY_KEY_REUSED');
    all.push(added);
    keys.set(key, added.car);
    return ok(added.car, 201);
  };
}
