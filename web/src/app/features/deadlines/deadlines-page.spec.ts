import { TestBed } from '@angular/core/testing';
import { car, deadline, json, server, settled, surroundings } from '../../../testing/server';
import type { Deadline, Deadlines } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import DeadlinesPage from './deadlines-page';

const FAMILY = car().carId;
const VAN = '4f0d6c1e-1111-4222-8333-444455556666';
const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const cars = (...missing: Deadlines['cars'][number]['missing'][]): Deadlines['cars'] =>
  missing.map((kinds, i) => ({
    carId: [FAMILY, VAN][i] ?? id(i),
    name: ['Family car', 'Old van'][i] ?? '',
    missing: kinds,
  }));
const reply = (papers: Deadline[], of = cars([])) => json({ papers, cars: of } satisfies Deadlines);
const FOUR = [
  deadline({ paperId: id(1), kind: 'INSPECTION', validUntil: '2026-12-28', daysLeft: -3 }),
  deadline({ paperId: id(2), kind: 'VIGNETTE', validUntil: '2027-01-12', daysLeft: 12 }),
  deadline({ paperId: id(3), carId: VAN, carName: 'Old van' }),
  deadline({ paperId: id(4), carId: VAN, carName: 'Old van', kind: 'TAX', validUntil: '2027-06-30', daysLeft: 181 }),
];

describe('DeadlinesPage', () => {
  const show = async ({ language = 'en', answered = true } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(DeadlinesPage);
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
    /** The rows of the table with this first head. */
    const rows = (head: string) =>
      [...page.querySelectorAll('table')]
        .filter((table) => table.querySelector('th')?.textContent === head)
        .flatMap((table) => [...table.querySelectorAll('tbody tr')].map((row) => [...row.children].map(text)));
    const links = () => [...page.querySelectorAll('a')].map((a) => [text(a), a.getAttribute('href')]);
    const more = () => [...page.querySelectorAll('button')].filter((b) => text(b) === 'Show more');
    const press = async (button: HTMLButtonElement | undefined) => {
      button?.click();
      await settled(fixture);
    };
    const said = () => text(page);
    return { fixture, page, rows, links, more, press, said };
  };
  const at = (time: string) => vi.useFakeTimers({ now: new Date(time), toFake: ['Date'] });
  const shown = (state: DocumentVisibilityState) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
    document.dispatchEvent(new Event('visibilitychange'));
  };
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows the papers of both cars in the order of the service, and leads to the car of each', async () => {
    const asked = server(reply(FOUR, cars(['INSURANCE', 'TAX'], ['INSPECTION', 'VIGNETTE'])));
    const { page, rows, links, more, said } = await show();
    expect(page.textContent, 'read as one sentence').toContain('3 days since the inspection ended');
    expect(asked.map((r) => new URL(r.url).pathname)).toEqual(['/garage/v1/deadlines']);
    expect(rows('Paper')).toEqual([
      ['Inspection, Family car', 'Ended 3 days ago 28 December 2026'],
      ['Vignette, Family car', 'Soon, in 12 days 12 January 2027'],
      ['Insurance, Old van', 'In 90 days 31 March 2027'],
      ['Tax, Old van', 'In 181 days 30 June 2027'],
    ]);
    expect(said()).toContain('3 days since the inspection ended Family car · 28 December 2026');
    expect(said()).toContain('4 papers');
    expect(links()).toEqual([
      ['Inspection, Family car', `/cars/${FAMILY}`],
      ['Vignette, Family car', `/cars/${FAMILY}`],
      ['Insurance, Old van', `/cars/${VAN}`],
      ['Tax, Old van', `/cars/${VAN}`],
      ['Family car', `/cars/${FAMILY}`],
      ['Old van', `/cars/${VAN}`],
    ]);
    expect(more()).toEqual([]);
  });

  it.each([
    ['en', 'Name', 'Not added yet: Inspection', 'Not added yet: Insurance, Tax', 'Nothing is missing'],
    ['bg', 'Име', 'Още не е добавено: Технически преглед', 'Още не са добавени: Застраховка, Данък', 'Нищо не липсва'],
  ])('%s: names for each car the kinds without a paper', async (language, head, one, two, none) => {
    server(reply(FOUR, cars(['INSPECTION'], ['INSURANCE', 'TAX'], [])));
    const { rows, said } = await show({ language });
    expect(rows(head).map(([, missing]) => missing)).toEqual([one, two, none]);
    expect(said()).toContain(language === 'en' ? '3 cars' : '3 коли');
  });

  it('somebody without cars reads what to do first, and nothing else', async () => {
    server(reply([], []));
    const { page, links, said } = await show();
    expect(said()).toBe(
      'What ends next There is no car in your list. Add one and then its papers, and you see here what ends next. Add a car',
    );
    expect(links()).toEqual([['Add a car', '/cars/new']]);
    expect(page.querySelector('table')).toBeNull();
  });

  it('cars without any paper: says so, without a number, and leads to the cars', async () => {
    server(reply([], cars(['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX'])));
    const { rows, said } = await show();
    expect(said()).toContain('There are no papers yet. Open a car and add the one you have at hand.');
    expect(said()).not.toMatch(/Nothing ends|\d days|0 papers/);
    expect(rows('Paper')).toEqual([]);
    expect(rows('Name')).toEqual([['Family car', 'Not added yet: Insurance, Inspection, Vignette, Tax']]);
  });

  it.each([
    [31, true],
    [30, false],
    [0, false],
    [-1, false],
  ])('%i days left: nothing ends within 30 days is %s', async (daysLeft, far) => {
    server(reply([deadline({ daysLeft })]));
    const { said } = await show();
    expect(said().includes('Nothing ends within 30 days.')).toBe(far);
  });

  it.each([
    [
      -3,
      'Ended 3 days ago',
      '3 days since the insurance ended',
      'Изтече преди 3 дни',
      '3 дни откакто изтече застраховката',
    ],
    [-1, 'Ended yesterday', '1 day since the insurance ended', 'Изтече вчера', '1 ден откакто изтече застраховката'],
    [
      0,
      'Soon, today',
      'Today is the last day of the insurance',
      'Скоро, днес',
      'Днес е последният ден на застраховката',
    ],
    [1, 'Soon, tomorrow', '1 day until the insurance ends', 'Скоро, утре', '1 ден до края на застраховката'],
    [
      30,
      'Soon, in 30 days',
      '30 days until the insurance ends',
      'Скоро, след 30 дни',
      '30 дни до края на застраховката',
    ],
    [31, 'In 31 days', '31 days until the insurance ends', 'След 31 дни', '31 дни до края на застраховката'],
  ])('%i days left: says it in words in both languages', async (daysLeft, en, enLarge, bg, bgLarge) => {
    for (const [language, head, words, large] of [
      ['en', 'Paper', en, enLarge],
      ['bg', 'Документ', bg, bgLarge],
    ] as const) {
      server(reply([deadline({ daysLeft })]));
      const { rows, said } = await show({ language });
      expect(rows(head)[0]?.[1]).toMatch(new RegExp(`^${words} 31 `));
      expect(said()).toContain(large);
      TestBed.resetTestingModule();
    }
  });

  it('an insurance with an open part is there twice, and the part says that a payment is due', async () => {
    const part = deadline({ reason: 'PAYMENT', dueOn: '2027-01-10', daysLeft: 10 });
    server(reply([part, deadline(), deadline({ paperId: id(1), kind: 'TAX' })]));
    const { rows, said } = await show();
    expect(rows('Paper').slice(0, 2)).toEqual([
      ['Insurance, Family car', 'Payment due Soon, in 10 days 10 January 2027'],
      ['Insurance, Family car', 'In 90 days 31 March 2027'],
    ]);
    expect(said()).toContain('10 days until a payment for the insurance is due Family car · 10 January 2027');
    expect(said(), 'papers and not rows').toContain('2 papers');
  });

  it.each([
    ['en', -61, 'Payment due Overdue for 61 days', '61 days since a payment for the tax was due'],
    ['en', -1, 'Payment due Overdue since yesterday', '1 day since a payment for the tax was due'],
    ['en', 0, 'Payment due Soon, today', 'Today a payment for the tax is due'],
    ['en', 31, 'Payment due In 31 days', '31 days until a payment for the tax is due'],
    ['bg', -61, 'Дължима вноска Просрочена от 61 дни', '61 дни откакто изтече срокът за вноска от данъка'],
    ['bg', -1, 'Дължима вноска Просрочена от вчера', '1 ден откакто изтече срокът за вноска от данъка'],
    ['bg', 0, 'Дължима вноска Скоро, днес', 'Днес е срокът за вноска от данъка'],
    ['bg', 31, 'Дължима вноска След 31 дни', '31 дни до срока за вноска от данъка'],
  ])('%s: a part of a tax, %i days left', async (language, daysLeft, words, large) => {
    server(reply([deadline({ kind: 'TAX', reason: 'PAYMENT', daysLeft })]));
    const { rows, said } = await show({ language });
    expect(rows(language === 'en' ? 'Paper' : 'Документ')[0]?.[1]).toContain(words);
    expect(said()).toContain(large);
  });

  it('a car whose only paper is a tax that is paid: never that there are no papers', async () => {
    server(reply([], cars(['INSURANCE', 'INSPECTION', 'VIGNETTE'])));
    const { said } = await show();
    expect(said()).toContain('Nothing ends and no payment is due.');
    expect(said()).not.toContain('There are no papers yet');
  });

  it('while the answer is coming it says so, and never that there is nothing', async () => {
    let answer = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (answer = done)));
    const { fixture, said } = await show({ answered: false });
    expect(said()).toBe('What ends next Loading what ends next');
    answer(reply(FOUR));
    await settled(fixture);
    expect(said()).not.toContain('Loading');
    expect(said()).toContain('4 papers');
  });

  it('a failure never looks like an empty list, and can be repeated', async () => {
    server(json({ code: 'SYSTEM_UNAVAILABLE', detail: 'java.lang' }, 503), reply(FOUR));
    const { page, rows, press, said } = await show();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('not available right now');
    expect(said()).not.toMatch(/no car|no papers|Nothing|java/);
    await press([...page.querySelectorAll('button')].find((b) => b.textContent.includes('Try again')));
    expect(rows('Paper')).toHaveLength(4);
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it('shows twenty rows of each table, and more without asking again', async () => {
    const papers = Array.from({ length: 41 }, (_, i) => deadline({ paperId: id(i), daysLeft: i }));
    const many = Array.from({ length: 21 }, (_, i) => ({ carId: id(i), name: `Car ${i}`, missing: [] }));
    const asked = server(reply(papers, many));
    const { rows, more, press, said } = await show();
    const count = () => [rows('Paper').length, rows('Name').length, more().length];
    expect(count()).toEqual([20, 20, 2]);
    expect(said()).toContain('20 papers');
    expect(said()).toContain('20 cars');
    await press(more()[1]);
    expect(count()).toEqual([20, 21, 1]);
    await press(more()[0]);
    expect(count()).toEqual([40, 21, 1]);
    await press(more()[0]);
    expect(count()).toEqual([41, 21, 0]);
    expect(said()).toContain('41 papers');
    expect(asked).toHaveLength(1);
  });

  it('left open over night it asks again on the new day in Bulgaria, and keeps what it shows until then', async () => {
    at('2026-12-31T21:30:00Z'); // 23:30 there
    let answer = (_answer: Response): void => undefined;
    const asked = server(reply([deadline({ daysLeft: 1 })]), new Promise<Response>((done) => (answer = done)));
    const { fixture, said } = await show();
    shown('visible');
    await settled(fixture);
    expect(asked, 'the same day').toHaveLength(1);
    at('2026-12-31T22:30:00Z'); // 00:30 there
    shown('hidden');
    await settled(fixture);
    expect(asked, 'nobody looks').toHaveLength(1);
    shown('visible');
    await vi.waitFor(() => expect(asked).toHaveLength(2));
    expect(said()).toContain('Soon, tomorrow');
    expect(said()).not.toContain('Loading');
    answer(reply([deadline({ daysLeft: 0 })]));
    await settled(fixture);
    expect(said()).toContain('Soon, today');
  });
});
