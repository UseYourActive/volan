/** Days without a time, as the contract writes them: 2027-03-31. They are counted in UTC, where every day has 24 hours. */
const DAY = 24 * 60 * 60 * 1000;
const write = (moment: number) => new Date(moment).toISOString().slice(0, 10);

/** The day it is for the person now, in the time zone of their device. */
export function today(): string {
  const now = new Date();
  return write(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

const inBulgaria = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Sofia',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day it is in Bulgaria now: the latest one the service takes for an expense. */
export function todayInBulgaria(): string {
  const parts = inBulgaria.formatToParts(new Date());
  return (['year', 'month', 'day'] as const).map((type) => parts.find((p) => p.type === type)?.value).join('-');
}

/** Only the years the service takes. A field for a day passes through others while somebody types the year. */
export const hasPossibleYear = (day: string): boolean => /^(19|[2-9]\d)\d{2}-/.test(day);

/** Only the days from which the service counts on: the longest paper it proposes still ends in a year with four digits. */
export const isPossibleBeginning = (day: string): boolean => hasPossibleYear(day) && day <= '9996-12-31';

/** Whether this is a day of the calendar that the service takes; an address can say anything. */
export function isDay(text: string | undefined): text is string {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text) || !hasPossibleYear(text)) return false;
  const moment = Date.parse(text);
  return !Number.isNaN(moment) && write(moment) === text;
}

/** 0 is today, 1 tomorrow, -1 yesterday. */
export const daysFrom = (now: string, day: string): number => (Date.parse(day) - Date.parse(now)) / DAY;

export const dayAfter = (day: string): string => write(Date.parse(day) + DAY);

/** The last day of a year that begins on this one. */
export function yearFrom(first: string): string {
  const day = new Date(first);
  return write(Date.UTC(day.getUTCFullYear() + 1, day.getUTCMonth(), day.getUTCDate() - 1));
}
