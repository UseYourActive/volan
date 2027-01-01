import { isDay, ok, problem, todayThere } from './common.mjs';

/** In the order of the service: of two that cost the same, the one named first comes first. */
const COST_KINDS = ['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX', 'MAINTENANCE', 'REPAIR', 'TYRES', 'PARKING', 'TOLL', 'WASH', 'FINE', 'OTHER', 'FUEL'];

const MOST_YEARS = 50;

const two = (number) => String(number).padStart(2, '0');

/** The same day that many months later, or the last one of a shorter month. */
function monthsFrom(first, months) {
  const [year, month, date] = first.split('-').map(Number);
  const last = new Date(Date.UTC(year, month - 1 + months + 1, 0));
  return `${last.toISOString().slice(0, 7)}-${two(Math.min(date, last.getUTCDate()))}`;
}

const dayAfter = (last) => new Date(Date.parse(last) + 86_400_000).toISOString().slice(0, 10);

function monthsOf(from, to) {
  const months = [];
  for (let month = `${from.slice(0, 7)}-01`; month <= to; month = monthsFrom(month, 1)) months.push(month.slice(0, 7));
  return months;
}

/** What the car cost in a time: papers on the day they begin, fills and expenses on their own. The papers played here know no kilometres. */
export function costsOf({ papers, fills, expenses }, id, { method, url }) {
  if (id) return problem(404, 'HTTP_404');
  if (method !== 'GET') return problem(405, 'HTTP_405');
  const to = url.searchParams.get('to') ?? todayThere();
  if (!isDay(to)) return problem(400, 'INVALID_REQUEST');
  const from = url.searchParams.get('from') ?? monthsFrom(dayAfter(to), -12);
  if (!isDay(from) || from > to || to >= monthsFrom(from, 12 * MOST_YEARS)) return problem(400, 'INVALID_REQUEST');

  const parts = [
    ...papers.map(({ kind, validFrom, priceCents = 0 }) => ({ kind, on: validFrom, cents: priceCents })),
    ...fills.map(({ filledOn, totalCents, odometerKm }) => ({ kind: 'FUEL', on: filledOn, cents: totalCents, km: odometerKm })),
    ...expenses.map(({ kind, spentOn, totalCents, odometerKm }) => ({ kind, on: spentOn, cents: totalCents, km: odometerKm })),
  ].filter(({ on }) => on >= from && on <= to);
  const sum = (some) => some.reduce((cents, part) => cents + part.cents, 0);
  const totalCents = sum(parts);
  const readings = parts.flatMap(({ km }) => km ?? []);
  const kilometres = Math.max(...readings) - Math.min(...readings);
  return ok({
    from,
    to,
    totalCents,
    byKind: COST_KINDS.map((kind) => ({ kind, totalCents: sum(parts.filter((part) => part.kind === kind)) })).filter((one) => one.totalCents > 0).sort((a, b) => b.totalCents - a.totalCents),
    byMonth: monthsOf(from, to).map((month) => ({ month, totalCents: sum(parts.filter(({ on }) => on.startsWith(month))) })),
    ...(kilometres > 0 && { kilometres, centsPer100Km: Math.floor((totalCents * 100 + Math.floor(kilometres / 2)) / kilometres) }),
  });
}
