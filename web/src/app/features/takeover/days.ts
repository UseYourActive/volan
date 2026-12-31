import { isDay } from '../../shared/day';
import { fittingForms } from './fitting';

/** 2026-12-31, 31.12.2026, 31/12/2026 and 12/31/2026. */
export type DayForm = 'YEAR_FIRST' | 'DAY_WITH_POINTS' | 'DAY_WITH_SLASHES' | 'MONTH_WITH_SLASHES';

const PATTERNS: Record<DayForm, RegExp> = {
  YEAR_FIRST: /^(?<year>\d{4})-(?<month>\d{1,2})-(?<day>\d{1,2})$/,
  DAY_WITH_POINTS: /^(?<day>\d{1,2})\.(?<month>\d{1,2})\.(?<year>\d{4})$/,
  DAY_WITH_SLASHES: /^(?<day>\d{1,2})\/(?<month>\d{1,2})\/(?<year>\d{4})$/,
  MONTH_WITH_SLASHES: /^(?<month>\d{1,2})\/(?<day>\d{1,2})\/(?<year>\d{4})$/,
};
const FORMS = Object.keys(PATTERNS) as DayForm[];

/** 14:05, 14:05:00.000, 2:05 PM, 14:05 ч. With a time zone behind, the day could be another one here: it stays unread. */
const TIME = String.raw`(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:[.,]\d+)?)?(?:\s*(?:[ap]m|ч\.?))?`;
const DAY_AND_MORE = new RegExp(String.raw`^(?<date>[\d./-]+)(?:\s*г\.?)?(?:(?:T|,?\s+)${TIME})?$`, 'i');

/** The forms a column of days can have; two when day and month could be swapped everywhere. */
export const dayForms = (cells: readonly string[]): DayForm[] =>
  fittingForms(cells, FORMS, (cell, form) => dayIn(cell, form) !== undefined);

/** The day as the contract writes it, 2026-12-31. Undefined when the cell has another form or the day does not exist. */
export function dayIn(cell: string, form: DayForm): string | undefined {
  const { date = '' } = DAY_AND_MORE.exec(cell.trim())?.groups ?? {};
  const { year = '', month = '', day = '' } = PATTERNS[form].exec(date)?.groups ?? {};
  const written = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return isDay(written) ? written : undefined;
}
