// Plays the cars of the service garage for the client: enough to work on pages without starting it. It follows the contract
// api-management/used/garage-v1. The example of the orders is played beside it, in orders.mjs.
import { randomUUID } from 'node:crypto';

/** Made up; the plates belong to no country. */
const NAMES = ['Family car', 'Old van for the garden and everything that does not fit in it', 'Trailer', 'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkwagens'];

/** Anna has more cars than fit on a page; the others start with none. */
export function garage() {
  const all = Array.from({ length: 45 }, (_, i) => make('anna', NAMES[(45 - i - 1) % NAMES.length], i % 4 === 2 ? undefined : `TEST ${String(i + 1).padStart(3, '0')}`, new Date(Date.UTC(2026, 0, i + 1)).toISOString()));
  const keys = new Map();

  function make(owner, name, plate, createdAt = new Date().toISOString()) {
    return { owner, car: { carId: randomUUID(), name, ...(plate ? { plate } : {}), createdAt } };
  }
  const problem = (status, code) => ({ status, type: 'application/problem+json', body: { title: 'Refused', status, code, detail: 'A text nobody should see', requestId: randomUUID() } });
  const ok = (body, status = 200) => ({ status, type: 'application/json', body });

  /** @param {{ method: string, url: URL, headers: object, body: string }} call */
  return ({ method, url, headers, body }) => {
    let who;
    try { who = JSON.parse(Buffer.from(/^Bearer [^.]+\.([^.]+)\./.exec(headers.authorization)[1], 'base64url')); } catch { return problem(401, 'NOT_SIGNED_IN'); }
    if (!who.realm_access?.roles.includes('member')) return problem(403, 'NOT_ALLOWED');
    if (url.pathname !== '/garage/v1/cars') return problem(404, 'HTTP_404');
    if (method === 'GET') {
      const after = Number(url.searchParams.get('after') ?? all.length + 1);
      const size = Number(url.searchParams.get('size') ?? 20);
      const mine = all.map((one, i) => ({ ...one, number: i + 1 })).filter((c) => c.owner === who.sub && c.number < after).reverse();
      const page = mine.slice(0, size);
      return ok({ cars: page.map((c) => c.car), ...(mine.length > size ? { nextAfter: page.at(-1).number } : {}) });
    }
    if (method !== 'POST') return problem(405, 'HTTP_405');
    const { name, plate = '' } = JSON.parse(body);
    if (!headers['idempotency-key'] || !name?.trim() || name.length > 60 || plate.length > 12) return problem(400, 'INVALID_REQUEST');
    const added = make(who.sub, name, plate.trim().toUpperCase());
    const key = `${who.sub} ${headers['idempotency-key']}`;
    const before = keys.get(key);
    if (before) return before.name === added.car.name && before.plate === added.car.plate ? ok(before, 201) : problem(409, 'IDEMPOTENCY_KEY_REUSED');
    all.push(added);
    keys.set(key, added.car);
    return ok(added.car, 201);
  };
}
