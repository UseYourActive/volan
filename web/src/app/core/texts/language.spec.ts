import { TestBed } from '@angular/core/testing';
import { Language, languageOf } from './language';

describe('Language', () => {
  beforeEach(() => localStorage.clear());

  it('takes the first language of the person that we have, otherwise English', () => {
    expect(languageOf(['fr-FR', 'bg-BG', 'en']).name).toBe('Български');
    expect(languageOf(['fr']).name).toBe('English');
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
