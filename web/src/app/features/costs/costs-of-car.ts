import { answer, type Api, type CostKind, type Costs } from '../../core/api/api';
import { refuseWhatIsNoCar } from '../../shared/unknown-car';

/** The times a person can choose, with the word in the address. The first one stands for no word and for an unknown one. */
const WORDS = { months: undefined, thisYear: 'this-year', lastYear: 'last-year', everything: 'everything' } as const;
export type Time = keyof typeof WORDS;
export const TIMES = Object.keys(WORDS) as Time[];
export const timeOf = (word: string | undefined): Time =>
  TIMES.find((time) => word && WORDS[time] === word) ?? 'months';
export const wordFor = (time: Time): { time?: string } => (WORDS[time] ? { time: WORDS[time] } : {});

/** The longest time the service answers for. */
const MOST_YEARS = 50;
const MONTHS = 12;

/** The first and the last day to ask for. Whole months, so that twelve of them are twelve bars. */
export function daysOf(time: Time, today: string): { from: string; to: string } {
  const [year, month] = today.split('-').map(Number) as [number, number];
  const years = (first: number, last: number) => ({ from: `${first}-01-01`, to: `${last}-12-31` });
  switch (time) {
    case 'months':
      return { from: new Date(Date.UTC(year, month - MONTHS, 1)).toISOString().slice(0, 10), to: today };
    case 'thisYear':
      return years(year, year);
    case 'lastYear':
      return years(year - 1, year - 1);
    case 'everything':
      return years(year - MOST_YEARS + 1, year);
  }
}

/** The page below the car where somebody finds the entries of a kind. Papers stand on the page of the car itself. */
const PAPERS = { path: [] as string[], query: {} };
const HISTORY = { path: ['expenses'], query: { show: 'history' } };
const EXPENSES = { path: ['expenses'], query: {} };
export const ENTRIES: Record<CostKind, { path: string[]; query: { show?: string } }> = {
  INSURANCE: PAPERS,
  INSPECTION: PAPERS,
  VIGNETTE: PAPERS,
  TAX: PAPERS,
  MAINTENANCE: HISTORY,
  REPAIR: HISTORY,
  TYRES: HISTORY,
  PARKING: EXPENSES,
  TOLL: EXPENSES,
  WASH: EXPENSES,
  FINE: EXPENSES,
  OTHER: EXPENSES,
  FUEL: { path: ['fuel'], query: {} },
};

/** At most this many years fit below the bars of a phone. */
const MOST_LABELS = 6;
const STEPS = [1, 2, 5, 10];

/** Which months get their year written below: each January, or that of every second, fifth or tenth year. */
export function yearsBelow(months: string[]): { at: number; year: string }[] {
  const all = months.flatMap((month, at) => (month.endsWith('-01') ? [{ at, year: month.slice(0, 4) }] : []));
  const every = (step: number) => all.filter(({ year }) => Number(year) % step === 0);
  return every(STEPS.find((step) => every(step).length <= MOST_LABELS) ?? MOST_YEARS);
}

export async function costsOf(
  api: Api,
  carId: string,
  query: { from: string; to: string },
  signal: AbortSignal,
): Promise<Costs> {
  refuseWhatIsNoCar(carId);
  return answer(api.garage.GET('/garage/v1/cars/{carId}/costs', { params: { path: { carId }, query }, signal }));
}
