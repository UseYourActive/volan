import { computed, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import { bg } from './bg';
import { en, type Texts } from './en';

export const LANGUAGES = { en, bg } satisfies Record<string, Texts>;
export type LanguageCode = keyof typeof LANGUAGES;
const KEPT = 'language';
const CURRENCY = 'EUR';
/** How dates and amounts are written: day before month, as in the countries where the cars are. */
const WRITTEN = { en: 'en-GB', bg: 'bg' } satisfies Record<LanguageCode, string>;

const isLanguage = (code: string | null | undefined): code is LanguageCode => !!code && Object.hasOwn(LANGUAGES, code);
const codeOf = (wanted: readonly string[]): LanguageCode =>
  wanted.map((l) => l.slice(0, 2).toLowerCase()).find(isLanguage) ?? 'en';

/** The language this person chose before, or else the first one of their browser that we have. */
export const firstLanguage = (): LanguageCode => {
  let kept: string | null = null;
  try {
    kept = localStorage.getItem(KEPT);
  } catch {
    // The browser forbids to keep anything. The page that says so needs a language too
  }
  return isLanguage(kept) ? kept : codeOf(navigator.languages);
};

/** The language of the person, and everything that is written differently in each: texts, dates, money. */
@Injectable({ providedIn: 'root' })
export class Language {
  private readonly document = inject(DOCUMENT);
  private readonly chosen = signal(firstLanguage());

  readonly code = this.chosen.asReadonly();
  readonly texts = computed<Texts>(() => LANGUAGES[this.chosen()]);
  readonly all = Object.entries(LANGUAGES).map(([code, { name }]) => ({ code: code as LanguageCode, name }));

  private readonly written = computed(() => WRITTEN[this.chosen()]);
  private readonly moments = computed(
    () => new Intl.DateTimeFormat(this.written(), { dateStyle: 'long', timeStyle: 'short' }),
  );
  /** In UTC, because a day alone is read as its midnight there: in any other zone it could become the day before. */
  private readonly days = computed(
    () => new Intl.DateTimeFormat(this.written(), { dateStyle: 'long', timeZone: 'UTC' }),
  );
  private readonly lists = computed(() => new Intl.ListFormat(this.written(), { type: 'conjunction' }));
  private readonly months = computed(
    () => new Intl.DateTimeFormat(this.written(), { month: 'long', year: 'numeric', timeZone: 'UTC' }),
  );
  private readonly inEuro = computed(
    () => new Intl.NumberFormat(this.written(), { style: 'currency', currency: CURRENCY }),
  );
  private readonly exactAmount = computed(
    () =>
      new Intl.NumberFormat(this.written(), {
        style: 'currency',
        currency: CURRENCY,
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      }),
  );
  private readonly whole = computed(() => new Intl.NumberFormat(this.written(), { maximumFractionDigits: 0 }));
  private readonly oneDecimal = computed(
    () => new Intl.NumberFormat(this.written(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  );
  private readonly quantity = computed(
    () => new Intl.NumberFormat(this.written(), { minimumFractionDigits: 2, maximumFractionDigits: 3 }),
  );
  /** With a third decimal only when it is there. */
  private readonly typed = computed(
    () =>
      new Intl.NumberFormat(this.written(), { minimumFractionDigits: 2, maximumFractionDigits: 3, useGrouping: false }),
  );

  constructor() {
    effect(() => {
      this.document.documentElement.lang = this.chosen();
    });
  }

  choose(code: string): void {
    if (!isLanguage(code)) return;
    this.chosen.set(code);
    localStorage.setItem(KEPT, code);
  }

  date(moment: string): string {
    return this.moments().format(new Date(moment));
  }

  /** A day without a time, such as 2027-03-31. It is the same day in every time zone. */
  day(day: string): string {
    return this.days().format(new Date(day));
  }

  /** The first three letters of the month of a day. Not from `Intl`: it writes 02 for February in Bulgarian. */
  shortMonth(day: string): string {
    return this.month(day).slice(0, 3);
  }

  /** A day where little room is and its year is clear, such as 31 Mar. */
  shortDay(day: string): string {
    return `${Number(day.slice(8))} ${this.shortMonth(day)}`;
  }

  /** Several things in one sentence: "a, b and c". */
  list(things: readonly string[]): string {
    return this.lists().format(things);
  }

  /** The month of a day, such as March 2027. */
  month(day: string): string {
    return this.months().format(new Date(day));
  }

  /** The first letter of the name of a month, as it stands below a bar. */
  monthLetter(day: string): string {
    return this.month(day).charAt(0).toLocaleUpperCase(this.written());
  }

  money(cents: number): string {
    return this.inEuro().format(cents / 100);
  }

  /** The same words as `money`, cut before the cents, so that the euros can be written larger. */
  moneyInParts(cents: number): { euros: string; rest: string } {
    const parts = this.inEuro().formatToParts(cents / 100);
    const at = parts.findIndex(({ type }) => type === 'decimal');
    const text = (some: Intl.NumberFormatPart[]) => some.map(({ value }) => value).join('');
    return { euros: text(parts.slice(0, at)), rest: text(parts.slice(at)) };
  }

  /** An amount as somebody types it into a field, without the currency. */
  moneyToType(cents: number): string {
    return this.typed().format(cents / 100);
  }

  /** The price of one litre or kWh, with three decimals as at the pump. */
  unitPrice(euros: number): string {
    return this.exactAmount().format(euros);
  }

  kilometres(km: number): string {
    return this.texts().fuel.kilometresOf(this.whole().format(km));
  }

  /** Thousandths of a litre, a kilogram or a kWh, without the unit; a third decimal only when it is there. */
  amount(milli: number): string {
    return this.quantity().format(milli / 1000);
  }

  /** Thousandths for 100 km, without the unit and with one decimal. */
  consumption(milli: number): string {
    return this.oneDecimal().format(milli / 1000);
  }

  /** Thousandths as somebody types them into a field. */
  amountToType(milli: number): string {
    return this.typed().format(milli / 1000);
  }
}
