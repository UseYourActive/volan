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
  });
});
