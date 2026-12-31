import { TestBed } from '@angular/core/testing';
import { firstLanguage, Language } from './language';

describe('Language', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());
  const wants = (...languages: string[]) => vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);

  it('takes the first language of the person that we have, otherwise English', () => {
    wants('fr-FR', 'bg-BG', 'en');
    expect(firstLanguage()).toBe('bg');
    wants('fr');
    expect(firstLanguage()).toBe('en');
  });

  it('has a language also where the browser forbids to keep anything', () => {
    wants('bg-BG');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    expect(firstLanguage()).toBe('bg');
  });

  it('remembers a choice, and ignores what is no language', () => {
    TestBed.inject(Language).choose('bg');
    TestBed.inject(Language).choose('constructor');
    expect(TestBed.inject(Language).code()).toBe('bg');
    TestBed.resetTestingModule();
    expect(TestBed.inject(Language).code()).toBe('bg');
    TestBed.tick();
    expect(document.documentElement.lang).toBe('bg');
  });

  it('writes money and dates as people of the language do', () => {
    const language = TestBed.inject(Language);
    language.choose('en');
    expect(language.money(998)).toBe('€9.98');
    language.choose('bg');
    expect(language.money(998)).toMatch(/9,98\s€/);
    expect(language.date('2026-05-01T10:00:00Z')).toMatch(/май 2026/);
    language.choose('en');
    expect(language.date('2026-05-01T10:00:00Z')).toMatch(/^1 May 2026 at \d\d:00$/);
  });

  it('writes an amount for a field without the currency', () => {
    const language = TestBed.inject(Language);
    language.choose('en');
    expect([0, 5, 125000].map((cents) => language.moneyToType(cents))).toEqual(['0.00', '0.05', '1250.00']);
    language.choose('bg');
    expect(language.moneyToType(125050)).toBe('1250,50');
  });

  it('writes a day without a time, also on the days when the clock changes', () => {
    const language = TestBed.inject(Language);
    language.choose('en');
    const days = ['2027-03-27', '2027-03-28', '2027-03-29', '2026-10-24', '2026-10-25', '2026-10-26'];
    expect(days.map((day) => language.day(day))).toEqual([
      '27 March 2027',
      '28 March 2027',
      '29 March 2027',
      '24 October 2026',
      '25 October 2026',
      '26 October 2026',
    ]);
    language.choose('bg');
    expect(language.day('2027-03-31')).toBe('31 март 2027 г.');
  });
});
