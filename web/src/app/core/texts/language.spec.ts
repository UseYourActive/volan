import { TestBed } from '@angular/core/testing';
import { FEATURES } from './en';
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

  it('has every text and every code of the service in one feature only', () => {
    const texts = Object.values(FEATURES).flatMap((feature) => Object.keys(feature.texts));
    const codes = Object.values(FEATURES).flatMap((feature) => ('codes' in feature ? Object.keys(feature.codes) : []));
    for (const keys of [texts, codes]) expect(keys.filter((key, i) => keys.indexOf(key) !== i)).toEqual([]);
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

  it('cuts an amount before its cents, and the parts together are the same words', () => {
    const language = TestBed.inject(Language);
    for (const [code, euros, rest] of [
      ['en', '€12,345', '.60'],
      ['bg', '12 345', ',60 €'],
    ] as const) {
      language.choose(code);
      const parts = language.moneyInParts(1_234_560);
      expect([parts.euros, parts.rest].map((text) => text.replace(/\s/g, ' '))).toEqual([euros, rest]);
      expect(parts.euros + parts.rest).toBe(language.money(1_234_560));
    }
  });

  it('has one letter for each month', () => {
    const language = TestBed.inject(Language);
    const letters = () =>
      Array.from({ length: 12 }, (_, i) => language.monthLetter(`2026-${String(i + 1).padStart(2, '0')}-01`)).join('');
    language.choose('en');
    expect(letters()).toBe('JFMAMJJASOND');
    language.choose('bg');
    expect(letters()).toBe('ЯФМАМЮЮАСОНД');
  });

  it('writes an amount for a field without the currency', () => {
    const language = TestBed.inject(Language);
    language.choose('en');
    expect([0, 5, 125000].map((cents) => language.moneyToType(cents))).toEqual(['0.00', '0.05', '1250.00']);
    language.choose('bg');
    expect(language.moneyToType(125050)).toBe('1250,50');
  });

  it('writes kilometres, amounts and consumptions as people of the language do', () => {
    const language = TestBed.inject(Language);
    const all = () => [
      language.kilometres(84650),
      ...[45500, 45125, 20000].map((milli) => language.amount(milli)),
      ...[6240, 6250, 9000].map((milli) => language.consumption(milli)),
      language.unitPrice(1.37142),
      ...[45500, 45125, 1_000_000].map((milli) => language.amountToType(milli)),
    ];
    language.choose('en');
    expect(all()).toEqual([
      '84,650 km',
      ...['45.50', '45.125', '20.00'],
      ...['6.2', '6.3', '9.0'],
      '€1.371',
      ...['45.50', '45.125', '1000.00'],
    ]);
    language.choose('bg');
    expect(all().map((text) => text.replace(/\s/g, ' '))).toEqual([
      '84 650 км',
      ...['45,50', '45,125', '20,00'],
      ...['6,2', '6,3', '9,0'],
      '1,371 €',
      ...['45,50', '45,125', '1000,00'],
    ]);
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
    expect(language.month('2026-12-01')).toBe('декември 2026 г.');
    language.choose('en');
    expect(language.month('2026-12-31')).toBe('December 2026');
  });
});
