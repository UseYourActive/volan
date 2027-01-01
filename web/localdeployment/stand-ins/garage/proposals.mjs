// Plays what the rules in force give a new paper of each kind, and the names of insurers. The rules
// themselves, with their sources, are in services/garage/docs/paper-rules.md.
import { isDay, ok, problem, todayThere } from './common.mjs';

const DAY = 86_400_000;
const write = (moment) => new Date(moment).toISOString().slice(0, 10);
const plusDays = (day, days) => write(Date.parse(day) + days * DAY);

/** The day before the same day of a later month, or the last day of a month that has no such day. */
function afterMonths(day, months) {
  const [year, month, date] = day.split('-').map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return write(Date.UTC(year, month - 1 + months, date > last ? last : date - 1));
}

/** The price of a vignette from 2026-08-01, in cents. Before that day the played service knows none. */
const PRICES = { DAY: 530, WEEKEND: 660, WEEK: 1000, MONTH: 1990, QUARTER: 3590, YEAR: 6450 };
const FIRST_PRICE = '2026-08-01';
const MONTHS = { MONTH: 1, QUARTER: 3, YEAR: 12 };

export const isTime = (text) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text);
export const SORTS = Object.keys(PRICES);
export const RESULTS = ['PASSED', 'FAILED', 'NOT_YET_INSPECTED'];

function vignette(from, sort, startsAt) {
  const weekday = new Date(from).getUTCDay() || 7;
  const first = sort === 'WEEKEND' && weekday < 5 ? plusDays(from, 5 - weekday) : from;
  const last = {
    DAY: () => plusDays(from, startsAt && startsAt !== '00:00' ? 1 : 0),
    WEEKEND: () => plusDays(from, 7 - weekday),
    WEEK: () => plusDays(from, 6),
  }[sort] ?? (() => afterMonths(from, MONTHS[sort]));
  return { validFrom: first, validUntil: last(), ...(first >= FIRST_PRICE && { priceCents: PRICES[sort] }) };
}

function inspection(from, result, year) {
  if (result === 'FAILED') return { validFrom: from, validUntil: from };
  const first = year !== undefined && Number(from.slice(0, 4)) - year <= 3;
  return { validFrom: from, validUntil: afterMonths(from, result === 'PASSED' ? (first ? 24 : 12) : 36) };
}

/** In how many parts each can be paid. */
export const PARTS = { INSURANCE: [1, 2, 4], TAX: [1, 2] };

/** The same day of a later month, or the last day of a month that has no such day. */
function sameDayAfter(day, months) {
  const [year, month, date] = day.split('-').map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return write(Date.UTC(year, month - 1 + months, Math.min(date, last)));
}

const insurance = (from, parts) => ({
  validFrom: from,
  validUntil: afterMonths(from, 12),
  payments: Array.from({ length: parts }, (_, i) => sameDayAfter(from, (i * 12) / parts)),
});

function tax(from, parts) {
  const on = (day) => `${from.slice(0, 4)}-${day}`;
  const days = { validFrom: on('01-01'), validUntil: on('10-31') };
  if (parts === 2) return { ...days, payments: [on('06-30'), on('10-31')] };
  const cheaper = on('04-30');
  return todayThere() > cheaper ? { ...days, payments: [on('06-30')] } : { ...days, payments: [cheaper], discountUntil: cheaper, discountPercent: 5 };
}

const INSURERS = ['Алианц България', 'Армеец', 'Бул Инс', 'Булстрад', 'Групама', 'Дженерали', 'ДЗИ', 'Евроинс', 'Лев Инс', 'ОЗК'];
export const insurersOf = (method) => (method === 'GET' ? ok({ insurers: INSURERS }) : problem(405, 'HTTP_405'));

export function proposalOf({ car }, id, { method, url }) {
  if (id) return problem(404, 'HTTP_404');
  if (method !== 'GET') return problem(405, 'HTTP_405');
  const { kind, from, sort, startsAt, result, parts } = Object.fromEntries(url.searchParams);
  if (!isDay(from ?? '') || from > '9996-12-31') return problem(400, 'INVALID_REQUEST');
  if (parts !== undefined && !PARTS[kind]?.includes(Number(parts))) return problem(400, 'INVALID_REQUEST');
  if (kind === 'VIGNETTE') {
    const fits = SORTS.includes(sort) && !result && (startsAt === undefined || (sort === 'DAY' && isTime(startsAt)));
    return fits ? ok(vignette(from, sort, startsAt)) : problem(400, 'INVALID_REQUEST');
  }
  if (sort !== undefined || startsAt !== undefined) return problem(400, 'INVALID_REQUEST');
  if (kind === 'INSPECTION') return RESULTS.includes(result) ? ok(inspection(from, result, car.year)) : problem(400, 'INVALID_REQUEST');
  if (!PARTS[kind] || result) return problem(400, 'INVALID_REQUEST');
  return ok((kind === 'TAX' ? tax : insurance)(from, Number(parts ?? 1)));
}
