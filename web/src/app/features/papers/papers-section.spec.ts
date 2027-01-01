import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { car, json, paper, server, settled, surroundings } from '../../../testing/server';
import type { Paper } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { readPapers } from './papers-of-car';
import { PapersSection } from './papers-section';

const CAR = `/cars/${car().carId}`;
const OTHER = '4f0d6c1e-1111-4222-8333-444455556666';
const list = (papers: Paper[], nextAfter?: string) => json({ papers, nextAfter });

/** As the page of a car does it: the page reads the papers, the section shows them. */
@Component({
  selector: 'app-page-of-car',
  imports: [PapersSection],
  template: '<app-papers-section [carId]="carId()" [papers]="papers" [archived]="archived()" />',
})
class PageOfCar {
  readonly carId = input.required<string>();
  readonly archived = input(false);
  protected readonly papers = readPapers(this.carId);
}

describe('PapersSection', () => {
  const show = async ({ archived = false, language = 'en', answered = true } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(PageOfCar);
    fixture.componentRef.setInput('carId', car().carId);
    fixture.componentRef.setInput('archived', archived);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    /** What stands in different parts is read apart. */
    const text = (element: Element) => {
      const parts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const words: string[] = [];
      while (parts.nextNode()) words.push(parts.currentNode.textContent?.trim() ?? '');
      return words.filter(Boolean).join(' ');
    };
    const rows = () => [...page.querySelectorAll('li')].map(text);
    const links = () => [...page.querySelectorAll('a')].map((a) => [text(a), a.getAttribute('href')]);
    const press = async (name: string) => {
      [...page.querySelectorAll('button')].find((b) => text(b) === name)?.click();
      await settled(fixture);
    };
    const pressNamed = async (name: string) => {
      const found = page.querySelector<HTMLElement>(`button[aria-label="${name}"]`);
      if (!found) throw new Error(`there is no button ${name}`);
      found.click();
      await settled(fixture);
    };
    const openEarlier = async () => {
      const details = page.querySelector('details');
      if (!details) throw new Error('there are no earlier papers');
      details.open = true;
      details.dispatchEvent(new Event('toggle'));
      await settled(fixture);
    };
    const cells = () => [...page.querySelectorAll('tbody tr')].map((r) => [...r.children].map(text));
    return { fixture, page, rows, links, press, pressNamed, openEarlier, cells };
  };
  const at = (time: string) => vi.useFakeTimers({ now: new Date(time), toFake: ['Date'] });
  beforeEach(() => at('2026-12-31T12:00:00'));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows what ends first on top, then the kinds without a paper, each with its way on', async () => {
    const asked = server(
      list([
        paper({ priceCents: 25000, note: 'Paid in two parts' }),
        paper({ paperId: OTHER, kind: 'INSPECTION', validFrom: '2025-12-29', validUntil: '2026-12-28' }),
      ]),
    );
    const { page, rows, links } = await show();
    expect(new URL(asked[0]?.url ?? '').pathname).toBe(`/garage/v1${CAR}/papers`);
    expect(rows()).toEqual([
      'Inspection Ended 3 days ago, on 28 December 2026 Renew the inspection',
      'Insurance Ends in 90 days, on 31 March 2027 €250.00 · Paid in two parts Renew the insurance',
      'Vignette Not added yet Add a vignette',
      'Tax Not added yet Add a tax',
    ]);
    expect(links()).toEqual([
      ['Inspection', `${CAR}/papers/${OTHER}`],
      ['Renew the inspection', `${CAR}/papers/new?kind=INSPECTION&from=2026-12-29`],
      ['Insurance', `${CAR}/papers/${paper().paperId}`],
      ['Renew the insurance', `${CAR}/papers/new?kind=INSURANCE&from=2027-04-01`],
      ['Add a vignette', `${CAR}/papers/new?kind=VIGNETTE`],
      ['Add a tax', `${CAR}/papers/new?kind=TAX`],
    ]);
    expect(page.querySelector('details')).toBeNull();
  });

  it('shows the sort of a vignette, and the result and the kilometres of an inspection', async () => {
    const inspection = { kind: 'INSPECTION', inspection: { result: 'PASSED', odometerKm: 123456 } } as const;
    server(
      list([
        paper({ kind: 'VIGNETTE', vignette: { sort: 'YEAR' }, priceCents: 6450 }),
        paper({ paperId: OTHER, validUntil: '2027-05-01', ...inspection }),
        paper({ validUntil: '2026-01-01', current: false, kind: 'INSPECTION', inspection: { result: 'FAILED' } }),
      ]),
    );
    const { rows, links, cells, openEarlier } = await show();
    expect(rows()[0]).toContain('on 31 March 2027 Year · €64.50');
    expect(rows()[1]).toContain('on 1 May 2027 Passed · 123,456 km');
    expect(links()[1]).toEqual(['Renew the vignette', `${CAR}/papers/new?kind=VIGNETTE&from=2027-04-01&sort=YEAR`]);
    await openEarlier();
    expect(cells()[0]?.[0]).toBe('Inspection, 1 April 2026 to 1 January 2026 Failed');
  });

  it.each([
    ['2026-12-31', 'Ends today, on 31 December 2026', 'Изтича днес, на 31 декември 2026 г.'],
    ['2027-01-01', 'Ends tomorrow, on 1 January 2027', 'Изтича утре, на 1 януари 2027 г.'],
    ['2026-12-30', 'Ended yesterday, on 30 December 2026', 'Изтече вчера, на 30 декември 2026 г.'],
    ['2027-01-12', 'Ends in 12 days, on 12 January 2027', 'Изтича след 12 дни, на 12 януари 2027 г.'],
    ['2026-12-28', 'Ended 3 days ago, on 28 December 2026', 'Изтече преди 3 дни, на 28 декември 2026 г.'],
  ])('says in words when %s is, just after and just before midnight', async (validUntil, en, bg) => {
    for (const time of ['2026-12-31T00:30:00', '2026-12-31T23:30:00'])
      for (const [language, words] of [
        ['en', en],
        ['bg', bg],
      ] as const) {
        at(time);
        server(list([paper({ validFrom: '2026-01-01', validUntil })]));
        const { rows } = await show({ language });
        expect(rows()[0], `${time} ${language}`).toContain(words);
        TestBed.resetTestingModule();
      }
  });

  it('a page that was open over night counts from the new day', async () => {
    server(list([paper({ validUntil: '2027-01-01' })]));
    const { fixture, rows } = await show();
    expect(rows()[0]).toContain('Ends tomorrow');
    at('2027-01-01T07:00:00');
    document.dispatchEvent(new Event('visibilitychange'));
    await settled(fixture);
    expect(rows()[0]).toContain('Ends today');
  });

  it('says when a renewed paper begins, but not of one that has begun', async () => {
    server(
      list([
        paper({ validFrom: '2027-04-01', validUntil: '2028-03-31' }),
        paper({ paperId: OTHER, kind: 'TAX', validFrom: '2026-12-31' }),
      ]),
    );
    const { rows } = await show();
    expect(rows()[1]).toContain('Begins on 1 April 2027');
    expect(rows()[0]).not.toContain('Begins');
  });

  it('a free paper costs 0, and what is null is not known', async () => {
    const unknown = { priceCents: null, note: null } as unknown as Partial<Paper>;
    server(list([paper({ priceCents: 0 }), paper({ paperId: OTHER, kind: 'TAX', ...unknown })]));
    const { rows } = await show();
    expect(rows()[0]).toContain('€0.00');
    expect(rows()[1]).toBe('Tax Ends in 90 days, on 31 March 2027 Add the next tax');
  });

  const part = (dueOn: string, paid = false) => ({ dueOn, paid });
  const inTwo = (first = false, second = false) =>
    paper({ insurance: { payments: [part('2026-04-01', first), part('2026-10-01', second)] } });
  const PAID = 'Paid: the part until 1 October 2026';
  const BACK = 'Take back: the part until 1 October 2026';
  const WARNING = 'The insurer may end the insurance, from 15 days after that day when the policy says so.';

  it('ticks an open part without loading the papers again, and takes it back', async () => {
    const asked = server(list([inTwo(true)]), json(inTwo(true, true)), json(inTwo(true)));
    const { page, rows, pressNamed } = await show();
    expect(rows()[0]).toContain('To pay until 1 October 2026 Paid');
    expect(rows()[0]).not.toContain('1 April 2026');
    await pressNamed(PAID);
    expect(asked[1]?.method).toBe('PUT');
    expect(new URL(asked[1]?.url ?? '').pathname).toBe(
      `/garage/v1${CAR}/papers/${paper().paperId}/payments/2026-10-01`,
    );
    expect(await asked[1]?.json()).toEqual({ paid: true });
    expect(asked, 'nothing is loaded again').toHaveLength(2);
    expect(rows()[0]).toContain('Paid: the part until 1 October 2026 Take back All parts are paid.');
    await pressNamed(BACK);
    expect(await asked[2]?.json()).toEqual({ paid: false });
    expect(rows()[0]).toContain('To pay until 1 October 2026 Paid');
    expect(page.textContent).not.toContain('All parts are paid.');
  });

  it('a part that was paid before the page was opened is not taken back here', async () => {
    server(
      list([
        inTwo(true, true),
        paper({ paperId: OTHER, kind: 'TAX', tax: { year: 2026, payments: [part('2026-04-30', true)] } }),
      ]),
    );
    const { rows, page } = await show();
    expect(rows().filter((row) => row.includes('All parts are paid.'))).toHaveLength(1);
    expect(rows().filter((row) => row.includes('It is paid.'))).toHaveLength(1);
    expect(page.querySelectorAll('li button')).toHaveLength(0);
  });

  it('when the service refuses, the part stays open and the reason is shown', async () => {
    server(list([inTwo(true)]), json({ code: 'PAYMENT_NOT_FOUND' }, 404), json(inTwo(true, true)));
    const { page, rows, pressNamed } = await show();
    await pressNamed(PAID);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('No part is due on this day.');
    expect(rows()[0]).toContain('To pay until 1 October 2026');
    await pressNamed(PAID);
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(rows()[0]).toContain('All parts are paid.');
  });

  it('while it works a second press does nothing', async () => {
    let reply = (_answer: Response): void => undefined;
    const asked = server(list([inTwo(true)]), new Promise<Response>((done) => (reply = done)));
    const { fixture, page, pressNamed } = await show();
    await pressNamed(PAID);
    await pressNamed(PAID);
    expect(asked).toHaveLength(2);
    expect(page.querySelector('li button')?.getAttribute('aria-disabled')).toBe('true');
    reply(json(inTwo(true, true)));
    await settled(fixture);
  });

  it.each([
    ['2026-10-01', false],
    ['2026-10-02', true],
    ['2027-03-31', true],
    ['2027-04-01', false], // the insurance itself has ended
  ])('on %s the sentence about the end of the insurance is there: %s', async (now, there) => {
    at(`${now}T12:00:00`);
    server(list([inTwo(true)]));
    const { page } = await show();
    expect(page.textContent.includes(WARNING)).toBe(there);
  });

  it('a paid part and a tax bring no such sentence', async () => {
    const tax = { year: 2026, payments: [part('2026-04-30')] };
    server(list([inTwo(true, true), paper({ paperId: OTHER, kind: 'TAX', tax })]));
    const { page } = await show();
    expect(page.textContent).toContain('To pay until 30 April 2026');
    expect(page.textContent).not.toContain('The insurer may');
  });

  it('a paper without parts says nothing about them', async () => {
    server(list([paper()]));
    const { page } = await show();
    expect(page.textContent).not.toMatch(/paid|To pay/i);
  });

  it('an archived car shows its open parts without "Paid"', async () => {
    server(list([inTwo(true)]));
    const { page, rows } = await show({ archived: true });
    expect(rows()[0]).toContain('To pay until 1 October 2026');
    expect(page.querySelectorAll('button')).toHaveLength(0);
  });

  it('an earlier paper with an open part is open from the beginning, and stays so once it is paid', async () => {
    const next = paper({ paperId: OTHER, validFrom: '2027-04-01', validUntil: '2028-03-31' });
    server(list([next, { ...inTwo(true), current: false }]), json({ ...inTwo(true, true), current: false }));
    const { cells, pressNamed } = await show();
    expect(cells()[0]?.[0]).toContain('To pay until 1 October 2026 Paid');
    await pressNamed(PAID);
    expect(cells()[0]?.[0]).toContain('All parts are paid.');
  });

  it.each([
    [{ validUntil: '2026-10-31' }, 2027],
    [{ validUntil: '2027-02-10', tax: { year: 2026 } }, 2027],
  ])('the next tax is for the year after the last one: %j', async (said, year) => {
    server(list([paper({ kind: 'TAX', validFrom: '2026-01-01', ...said })]));
    const { links } = await show();
    expect(links()).toContainEqual(['Add the next tax', `${CAR}/papers/new?kind=TAX&from=${year}-01-01`]);
  });

  it('reads every page before it says that a kind has no paper', async () => {
    let second = (_answer: Response): void => undefined;
    const asked = server(list([paper()], '2027-03-31_7'), new Promise<Response>((done) => (second = done)));
    const { fixture, page, rows } = await show({ answered: false });
    await vi.waitFor(() => expect(asked).toHaveLength(2));
    expect(new URL(asked[1]?.url ?? '').searchParams.get('after')).toBe('2027-03-31_7');
    expect(page.textContent).toContain('Loading the papers');
    expect(rows()).toEqual([]);
    second(list([paper({ paperId: OTHER, kind: 'TAX', validUntil: '2026-01-31' })]));
    await settled(fixture);
    expect(rows()[0]).toContain('Tax Ended');
    expect(page.textContent).not.toContain('Add a tax');
  });

  it('says that the papers are coming, and that there are none only when the server said so', async () => {
    let reply = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (reply = done)));
    const { fixture, page, rows } = await show({ answered: false });
    expect(page.textContent).toContain('Loading the papers');
    expect(page.textContent).not.toContain('no papers');
    reply(list([]));
    await settled(fixture);
    expect(page.textContent).toContain('There are no papers yet. Add the one you have at hand.');
    expect(rows()).toHaveLength(4);
  });

  it('a failure is not "no papers", and can be repeated', async () => {
    server(json({ code: 'SYSTEM_UNAVAILABLE' }, 503), list([paper()]));
    const { page, rows, press } = await show();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('not available right now');
    expect(page.textContent).not.toContain('no papers');
    expect(page.textContent).not.toContain('Not added yet');
    await press('Try again');
    expect(rows()).toHaveLength(4);
  });

  it('keeps the earlier ones behind their number, twenty at a time', async () => {
    const earlier = Array.from({ length: 21 }, (_, i) =>
      paper({
        paperId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
        validFrom: `${2025 - i}-04-01`,
        validUntil: `${2026 - i}-03-31`,
        current: false,
      }),
    );
    server(list([paper(), { ...earlier[0]!, priceCents: 24000, note: 'Paid at once' }, ...earlier.slice(1)]));
    const { page, links, cells, press, openEarlier } = await show();
    expect(page.querySelector('summary')?.textContent).toBe('Earlier papers (21)');
    expect(page.querySelector('table')).toBeNull();
    await openEarlier();
    expect(cells()).toHaveLength(20);
    expect(cells()[0]).toEqual(['Insurance, 1 April 2025 to 31 March 2026 Paid at once', '€240.00']);
    expect(cells()[1]).toEqual(['Insurance, 1 April 2024 to 31 March 2025', '']);
    expect(links()).toContainEqual([
      'Insurance, 1 April 2025 to 31 March 2026',
      `${CAR}/papers/${earlier[0]?.paperId}`,
    ]);
    expect(page.textContent).toContain('20 papers');
    await press('Show more');
    expect(cells()).toHaveLength(21);
    expect(page.textContent).toContain('21 papers');
    expect(page.textContent).not.toContain('Show more');
  });

  it('of an archived car the papers can only be read', async () => {
    server(list([paper(), paper({ paperId: OTHER, validUntil: '2026-03-31', current: false })]));
    const { page, rows, cells, openEarlier } = await show({ archived: true });
    await openEarlier();
    expect(rows()).toEqual(['Insurance Ends in 90 days, on 31 March 2027']);
    expect(cells()).toHaveLength(1);
    expect(page.querySelectorAll('a, button')).toHaveLength(0);
  });

  it('an archived car without papers is not asked to get any', async () => {
    server(list([]));
    const { page, rows } = await show({ archived: true });
    expect(page.textContent).toContain('This car has no papers.');
    expect(rows()).toEqual([]);
  });

  it('a late answer about another car is thrown away', async () => {
    let late = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (late = done)), list([paper({ kind: 'TAX' })]));
    const { fixture, rows } = await show({ answered: false });
    fixture.componentRef.setInput('carId', OTHER);
    fixture.detectChanges();
    late(list([paper()]));
    await settled(fixture);
    expect(rows()[0]).toContain('Tax Ends');
    expect(rows()[1]).toBe('Insurance Not added yet Add an insurance');
  });
});
