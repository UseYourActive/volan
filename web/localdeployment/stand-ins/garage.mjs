// Plays the cars of the service garage for the client: enough to work on pages without starting it. It follows the contract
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

/** Anna has more cars than fit on a page; the others start with none. */
export function garage() {
  const all = Array.from({ length: 45 }, (_, i) => make('anna', details(i), new Date(Date.UTC(2026, 0, i + 1)).toISOString()));
  const keys = new Map();

  function make(owner, said, createdAt = new Date().toISOString()) {
    return { owner, car: { carId: randomUUID(), ...said, createdAt } };
  }
  const problem = (status, code) => ({ status, type: 'application/problem+json', body: { title: 'Refused', status, code, detail: 'A text nobody should see', requestId: randomUUID() } });
  const ok = (body, status = 200) => ({ status, type: 'application/json', body });

  /** @param {{ method: string, url: URL, headers: object, body: string }} call */
  return ({ method, url, headers, body }) => {
    let who;
    try { who = JSON.parse(Buffer.from(/^Bearer [^.]+\.([^.]+)\./.exec(headers.authorization)[1], 'base64url')); } catch { return problem(401, 'NOT_SIGNED_IN'); }
    if (!who.realm_access?.roles.includes('member')) return problem(403, 'NOT_ALLOWED');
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
