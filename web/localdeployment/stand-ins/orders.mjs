// Plays the service garage for the client: enough to work on pages without starting it. It follows the contract in
// api-management/used; whether the two really fit is tested with the real service (devtools, tools/local/cluster.mjs test).
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PRICES = { 'TEA-0001': 499, 'TEA-0002': 450, 'TEA-0003': 625, 'CUP-0001': 890, 'CUP-0002': 1250, 'TIN-0001': 299, 'POT-0001': 6900, 'BAG-0001': 1 };
const MOST = 500_000;

/** Anna has every order of the file, so there is one person with a long list; the others start with none. */
export function orders(file) {
  const all = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
    .map(({ key, placedAt, items }, i) => make('anna', key, items, placedAt, ['PLACED', 'SHIPPED', 'SHIPPED', 'CANCELLED'][i % 4]));
  const keys = new Map();

  function make(customerId, orderId, items, placedAt, status = 'PLACED') {
    const priced = items.map((i) => ({ ...i, unitPriceCents: PRICES[i.sku] }));
    return { orderId, customerId, status, totalCents: priced.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0), placedAt, items: priced };
  }
  const problem = (status, code) => ({ status, type: 'application/problem+json', body: { title: 'Refused', status, code, detail: 'A text nobody should see', requestId: randomUUID() } });
  const ok = (body, status = 200) => ({ status, type: 'application/json', body });

  /** @param {{ method: string, url: URL, headers: object, body: string }} call */
  return ({ method, url, headers, body }) => {
    let who;
    try { who = JSON.parse(Buffer.from(/^Bearer [^.]+\.([^.]+)\./.exec(headers.authorization)[1], 'base64url')).sub; } catch { return problem(401, 'NOT_SIGNED_IN'); }
    const [, id, more] = /^\/orders\/v1\/orders(?:\/([^/]+))?(\/cancellation)?$/.exec(url.pathname) ?? [null, null, 'nothing'];
    if (more === 'nothing') return problem(404, 'HTTP_404');
    if (!id && method === 'GET') {
      const after = Number(url.searchParams.get('after') ?? all.length + 1);
      const size = Number(url.searchParams.get('size') ?? 20);
      const mine = all.map((order, i) => ({ order, number: i + 1 })).filter((o) => o.order.customerId === who && o.number < after).reverse();
      const page = mine.slice(0, size);
      return ok({ orders: page.map((o) => o.order), ...(mine.length > size ? { nextAfter: page.at(-1).number } : {}) });
    }
    if (!id && method === 'POST') {
      const { items } = JSON.parse(body);
      const key = `${who} ${headers['idempotency-key']}`;
      if (keys.has(key)) return ok(keys.get(key), 201);
      if (!headers['idempotency-key'] || !items?.length || items.some((i) => !/^[A-Z]{3}-\d{4}$/.test(i.sku) || !(i.quantity >= 1 && i.quantity <= 99))) return problem(400, 'INVALID_REQUEST');
      if (items.some((i) => !Object.hasOwn(PRICES, i.sku))) return problem(422, 'UNKNOWN_PRODUCT');
      const order = make(who, randomUUID(), items, new Date().toISOString());
      if (order.totalCents > MOST) return problem(422, 'ORDER_TOO_LARGE');
      all.push(order);
      keys.set(key, order);
      return ok(order, 201);
    }
    const at = all.findIndex((o) => o.orderId === id && o.customerId === who);
    if (at < 0) return problem(404, 'ORDER_NOT_FOUND');
    if (more && method === 'POST') {
      if (all[at].status === 'SHIPPED') return problem(409, 'ORDER_STATE_CONFLICT');
      all[at] = { ...all[at], status: 'CANCELLED' };
    }
    return ok(all[at]);
  };
}
