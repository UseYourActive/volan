// Plays the cars and papers of the service garage for the client: enough to work on pages without starting it. It follows the contract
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
/** A day that many days from now, as the contract writes it. */
const day = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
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

/** Anna has more cars than fit on a page; the others start with none. */
export function garage() {
  const all = Array.from({ length: 45 }, (_, i) => make('anna', details(i), new Date(Date.UTC(2026, 0, i + 1)).toISOString()));
  for (const { car, papers } of all) if (car.name === NAMES[1]) papers.push(...somePapers());
  const keys = new Map();

  function make(owner, said, createdAt = new Date().toISOString()) {
    return { owner, car: { carId: randomUUID(), ...said, createdAt }, papers: [] };
  }
  const problem = (status, code) => ({ status, type: 'application/problem+json', body: { title: 'Refused', status, code, detail: 'A text nobody should see', requestId: randomUUID() } });
  const ok = (body, status = 200) => ({ status, type: 'application/json', body });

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
