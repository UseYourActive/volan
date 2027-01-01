import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { car, json, paper, server, settled, surroundings } from '../../../testing/server';
import type { Paper, PaperKind } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { EndsNext } from './ends-next';
import { readPapers } from './papers-of-car';

@Component({
  selector: 'app-page-of-car',
  imports: [EndsNext],
  template: '<app-ends-next [papers]="papers" [archived]="archived()" />',
})
class PageOfCar {
  readonly carId = input.required<string>();
  readonly archived = input(false);
  protected readonly papers = readPapers(this.carId);
}

const until = (kind: PaperKind, validUntil: string, more: Partial<Paper> = {}) =>
  paper({ paperId: `${kind} ${validUntil}`, kind, validFrom: '2026-01-01', validUntil, ...more });

describe('EndsNext', () => {
  const show = async (papers: Paper[] | Response | Promise<Response>, { language = 'en', archived = false } = {}) => {
    server(Array.isArray(papers) ? json({ papers }) : papers);
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(PageOfCar);
    fixture.componentRef.setInput('carId', car().carId);
    fixture.componentRef.setInput('archived', archived);
    fixture.autoDetectChanges();
    if (!(papers instanceof Promise)) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const said = () => [...page.querySelectorAll('.next p')].map((p) => p.textContent?.trim());
    const accent = () => !!page.querySelector('.large.soon');
    /** The names on the line, from top to bottom, each with the place of its mark. */
    const names = () =>
      [...page.querySelectorAll('text.name')].map((text) => [
        [...text.childNodes]
          .map((part) => part.textContent?.trim())
          .join(' ')
          .trim(),
        text.getAttribute('x'),
      ]);
    return { fixture, page, said, accent, names };
  };
  const at = (time: string) => vi.useFakeTimers({ now: new Date(time), toFake: ['Date'] });
  beforeEach(() => at('2026-12-31T12:00:00'));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ['2027-01-31', true, ['31 days', 'until the insurance ends'], ['31 дни', 'до края на застраховката']],
    [
      '2027-01-30',
      false,
      ['30 days', 'until the insurance ends', 'Ends soon'],
      ['30 дни', 'до края на застраховката', 'Изтича скоро'],
    ],
    [
      '2027-01-01',
      false,
      ['Tomorrow', 'is the last day of the insurance', 'Ends soon'],
      ['Утре', 'е последният ден на застраховката', 'Изтича скоро'],
    ],
    [
      '2026-12-31',
      false,
      ['Today', 'is the last day of the insurance', 'Ends soon'],
      ['Днес', 'е последният ден на застраховката', 'Изтича скоро'],
    ],
    ['2026-12-30', false, ['1 day', 'since the insurance ended'], ['1 ден', 'откакто изтече застраховката']],
    ['2026-12-28', false, ['3 days', 'since the insurance ended'], ['3 дни', 'откакто изтече застраховката']],
  ])('an insurance until %s: quiet %s', async (day, quiet, en, bg) => {
    for (const [language, words] of [
      ['en', en],
      ['bg', bg],
    ] as const) {
      const { said, accent } = await show([until('INSURANCE', day)], { language });
      expect(said()).toEqual(words);
      expect(accent()).toBe(!quiet);
      TestBed.resetTestingModule();
    }
  });

  it('counts to the current paper that ends first, and not to an earlier one', async () => {
    const { said } = await show([
      until('INSURANCE', '2027-06-30'),
      until('VIGNETTE', '2027-03-01'),
      until('VIGNETTE', '2026-03-01', { current: false }),
    ]);
    expect(said()).toEqual(['60 days', 'until the vignette ends']);
  });

  it('does not count to a tax that is paid, but to one with an open part', async () => {
    const tax = (paid: boolean) =>
      until('TAX', '2026-10-31', { tax: { year: 2026, payments: [{ dueOn: '2026-10-31', paid }] } });
    const first = await show([tax(true), until('INSURANCE', '2027-06-30')]);
    expect(first.said()[1]).toBe('until the insurance ends');
    expect(first.page.querySelector('.mark.soon')).toBeNull();
    TestBed.resetTestingModule();
    expect((await show([tax(true)])).said()).toEqual(['Nothing ends next.']);
    TestBed.resetTestingModule();
    expect((await show([tax(false)])).said()).toEqual(['61 days', 'since the last day to pay the tax']);
  });

  it('without papers it says what to do, and of an archived car nothing to do', async () => {
    const { said, page } = await show([]);
    expect(said()).toEqual(['Nothing ends next yet. Add the first paper below, and its days are counted here.']);
    expect(page.querySelector('app-year-line')).toBeNull();
    TestBed.resetTestingModule();
    expect((await show([], { archived: true })).said()).toEqual(['Nothing ends next.']);
  });

  it.each([
    ['en', 'Looking up what ends next'],
    ['bg', 'Проверява се какво изтича първо'],
  ])('until the papers are there it says only that they are on their way, in %s', async (language, words) => {
    const { said, page } = await show(new Promise<Response>(() => undefined), { language });
    expect(said()).toEqual([words]);
    // A screen reader hears it from the papers below
    expect(page.querySelector('app-loading')?.getAttribute('aria-hidden')).toBe('true');
    expect(page.querySelector('app-year-line')).toBeNull();
  });

  it('a page that was open over night counts from the new day', async () => {
    const { fixture, said } = await show([until('INSURANCE', '2027-01-02')]);
    expect(said()[0]).toBe('2 days');
    at('2027-01-01T07:00:00');
    document.dispatchEvent(new Event('visibilitychange'));
    await settled(fixture);
    expect(said()[0]).toBe('Tomorrow');
  });

  it('two papers with the same last day stand at the same place, each with its name', async () => {
    const { names, page } = await show([until('INSURANCE', '2027-03-01'), until('INSPECTION', '2027-03-01')]);
    expect(names()).toEqual([
      ['Insurance 1 Mar', '16.44%'],
      ['Inspection 1 Mar', '16.44%'],
    ]);
    const heights = [...page.querySelectorAll('text.name')].map((text) => text.getAttribute('y'));
    expect(new Set(heights).size).toBe(2);
  });

  it('four papers within one week over the change of the year, in Bulgarian', async () => {
    const { names, page } = await show(
      [
        until('TAX', '2027-01-03'),
        until('INSURANCE', '2026-12-31'),
        until('VIGNETTE', '2027-01-02'),
        until('INSPECTION', '2027-01-01'),
      ],
      { language: 'bg' },
    );
    expect(names()).toEqual([
      ['Застраховка 31 дек', '0%'],
      ['Преглед 1 яну', '0.27%'],
      ['Винетка 2 яну', '0.55%'],
      ['Данък 3 яну', '0.82%'],
    ]);
    const heights = [...page.querySelectorAll('text.name')].map((text) => Number(text.getAttribute('y')));
    expect(heights).toEqual([26, 50, 74, 98]);
  });

  it('an ended paper stands at the left end and says so', async () => {
    const ended = [until('INSURANCE', '2025-11-28')];
    expect((await show(ended)).names()).toEqual([['Insurance ended 28 Nov 2025', '0%']]);
    TestBed.resetTestingModule();
    expect((await show(ended, { language: 'bg' })).names()).toEqual([['Застраховка изтече на 28 ное 2025', '0%']]);
  });

  it('a paper that ends after more than twelve months is not on the line', async () => {
    const { names, page } = await show([until('INSURANCE', '2027-12-31'), until('INSPECTION', '2028-01-01')]);
    expect(names()).toEqual([['Insurance 31 Dec', '100%']]);
    expect(page.querySelectorAll('.mark')).toHaveLength(1);
    TestBed.resetTestingModule();
    const empty = await show([until('INSPECTION', '2028-01-01')]);
    expect(empty.names()).toEqual([]);
    expect(empty.page.querySelector('app-year-line')).not.toBeNull();
  });

  it('names the months from today on, also over the change of the year', async () => {
    at('2026-11-15T12:00:00');
    const { page } = await show([until('INSURANCE', '2027-03-31')]);
    expect([...page.querySelectorAll('text:not(.name)')].map((text) => text.textContent)).toEqual(
      'Today Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov'.split(' '),
    );
  });

  it('a screen reader does not read the drawing', async () => {
    const { page } = await show([until('INSURANCE', '2027-03-01')]);
    for (const drawing of page.querySelectorAll('svg')) expect(drawing.getAttribute('aria-hidden')).toBe('true');
    expect(page.querySelector('.next')?.textContent).not.toMatch(/March|2027/);
  });
});
