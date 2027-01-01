import { randomUUID } from 'node:crypto';
import { between, day, isDay, ok, problem } from './common.mjs';
import { isTime, PARTS, RESULTS, SORTS } from './proposals.mjs';

export const KINDS = ['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX'];

/** Of the old vans: one paper has ended, one ends later, two kinds have none, and there are earlier ones. Only one has details of its kind, the others are as from before there were any. */
export const somePapers = () => [
  { kind: 'INSURANCE', validFrom: day(-1005), validUntil: day(-641) },
  { kind: 'INSPECTION', validFrom: day(-733), validUntil: day(-369), priceCents: 3500 },
  { kind: 'INSURANCE', validFrom: day(-640), validUntil: day(-276), priceCents: 24000, note: 'Paid at once' },
  { kind: 'INSPECTION', validFrom: day(-368), validUntil: day(-3), priceCents: 4000, inspection: { result: 'PASSED', odometerKm: 76200, station: 'Example Station' } },
  { kind: 'INSURANCE', validFrom: day(-275), validUntil: day(90), priceCents: 25000, note: 'Paid in two parts' },
].map((said) => ({ paperId: randomUUID(), ...said }));

const line = (text, most) => text === undefined || (typeof text === 'string' && text.length <= most);

/** Each part has a day of its own, and they are sorted. */
const areParts = (payments, most) => Array.isArray(payments) && payments.length <= most
  && payments.every(({ dueOn, paid }, i) => isDay(dueOn ?? '') && typeof paid === 'boolean' && (i === 0 || payments[i - 1].dueOn < dueOn));

/** The details of each kind, as the contract allows them. */
const DETAILS = {
  insurance: ({ insurer, policyNumber, payments = [] }) => line(insurer, 80) && line(policyNumber, 40) && areParts(payments, Math.max(...PARTS.INSURANCE)),
  inspection: ({ result, odometerKm = 0, station }) => RESULTS.includes(result) && between(odometerKm, 0, 2_000_000) && line(station, 80),
  vignette: ({ sort, startsAt }) => SORTS.includes(sort) && (startsAt === undefined || (sort === 'DAY' && isTime(startsAt))),
  tax: ({ year, payments = [] }) => between(year, 1900, 9999) && areParts(payments, Math.max(...PARTS.TAX)),
};

/** What a person says about a paper as the service keeps it, or the code it refuses it with. */
function readPaper(body) {
  const said = JSON.parse(body);
  const { kind, validFrom, validUntil, priceCents, note = '' } = said;
  if (!KINDS.includes(kind) || !isDay(validFrom) || !isDay(validUntil) || note.length > 200) return 'INVALID_REQUEST';
  if (priceCents !== undefined && !(Number.isInteger(priceCents) && priceCents >= 0 && priceCents <= 10_000_000)) return 'INVALID_REQUEST';
  const of = Object.keys(DETAILS).filter((name) => said[name]);
  if (of.some((name) => name !== kind.toLowerCase() || !DETAILS[name](said[name]))) return 'INVALID_REQUEST';
  if (said.inspection?.result === 'FAILED' && validUntil !== validFrom) return 'FAILED_INSPECTION_ENDS_THE_SAME_DAY';
  if (validUntil < validFrom) return 'PAPER_ENDS_BEFORE_IT_BEGINS';
  const { payments = [] } = said.insurance ?? said.tax ?? {};
  if (payments.some(({ dueOn }) => dueOn < validFrom || dueOn > validUntil)) return 'PAYMENT_OUTSIDE_THE_PAPER';
  return { kind, validFrom, validUntil, ...(priceCents !== undefined && { priceCents }), ...(note.trim() && { note: note.trim() }), ...Object.fromEntries(of.map((name) => [name, said[name]])) };
}

/** Says whether one part is paid; everything else of the paper stays. */
function payment({ car, papers }, paperId, dueOn, body, shown) {
  const { paid } = JSON.parse(body);
  if (!isDay(dueOn) || typeof paid !== 'boolean') return problem(400, 'INVALID_REQUEST');
  const paper = papers.find((p) => p.paperId === paperId);
  if (!paper) return problem(404, 'PAPER_NOT_FOUND');
  if (car.archivedAt) return problem(409, 'CAR_ARCHIVED');
  const part = (paper.insurance ?? paper.tax)?.payments?.find((p) => p.dueOn === dueOn);
  if (!part) return problem(404, 'PAYMENT_NOT_FOUND');
  part.paid = paid;
  return ok(shown(paper));
}

/** The papers of one car. In `papers` they stand in the order they were added. */
export function papersOf({ car, papers }, paperId, { method, url, headers, body }, keys, dueOn) {
  const sorted = papers.map((paper, i) => ({ paper, place: `${paper.validUntil}_${String(i + 1).padStart(6, '0')}` })).sort((a, b) => (a.place < b.place ? 1 : -1));
  const shown = (paper) => ({ ...paper, current: sorted.find((p) => p.paper.kind === paper.kind)?.paper.paperId === paper.paperId });
  if (method === 'GET' && !paperId) {
    const after = url.searchParams.get('after');
    const size = Number(url.searchParams.get('size') ?? 20);
    const rest = sorted.filter((p) => !after || p.place < after);
    return ok({ papers: rest.slice(0, size).map((p) => shown(p.paper)), ...(rest.length > size && { nextAfter: rest[size - 1].place }) });
  }
  if (dueOn) return method === 'PUT' ? payment({ car, papers }, paperId, dueOn, body, shown) : problem(405, 'HTTP_405');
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
  if (paperId && papers[at].kind !== said.kind) return problem(422, 'PAPER_KIND_IS_FIXED');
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
