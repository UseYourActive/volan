import { computed, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import { bg } from './bg';
import { en, type Texts } from './en';

export const LANGUAGES = { en, bg } satisfies Record<string, Texts>;
export type LanguageCode = keyof typeof LANGUAGES;
const KEPT = 'language';
const CURRENCY = 'EUR';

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

  private readonly day = computed(
    () => new Intl.DateTimeFormat(this.chosen(), { dateStyle: 'long', timeStyle: 'short' }),
  );
  private readonly amount = computed(
    () => new Intl.NumberFormat(this.chosen(), { style: 'currency', currency: CURRENCY }),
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
    return this.day().format(new Date(moment));
  }

  money(cents: number): string {
    return this.amount().format(cents / 100);
  }
}
