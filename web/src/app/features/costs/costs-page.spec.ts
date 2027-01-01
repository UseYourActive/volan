import { TestBed } from '@angular/core/testing';
import { car, costs, json, server, settled, surroundings } from '../../../testing/server';
import type { CostKind } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import CostsPage from './costs-page';

const CAR = `/cars/${car().carId}`;
const ARCHIVED = car({ archivedAt: '2026-12-30T10:00:00Z' });
const NOTHING = costs({
  ...{ totalCents: 0, byKind: [], byMonth: [{ month: '2027-01', totalCents: 0 }] },
  ...{ kilometres: undefined, centsPer100Km: undefined },
});

/** Until the page shows that it waits: `settled` would wait for the answer too. */
const waiting = async () => {
  for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done));
};

describe('CostsPage', () => {
  const show = async ({
    carId = car().carId,
    time = undefined as string | undefined,
    language = 'en',
    answered = true,
  } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(CostsPage);
    fixture.componentRef.setInput('carId', carId);
    fixture.componentRef.setInput('time', time);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const words = (element: Element | null | undefined) => element?.textContent.replace(/\s+/g, ' ').trim();
    const says = (text: string) => !!words(page)?.includes(text);
    const rows = (name: string) =>
      [...page.querySelectorAll(`table[aria-label="${name}"] tbody tr`)].map((row) =>
        [...row.querySelectorAll('td')].map(words),
      );
    const address = (text: string) =>
      [...page.querySelectorAll('a')].find((a) => words(a) === text)?.getAttribute('href');
    const chosen = () => [...page.querySelectorAll('nav [aria-current=page]')].map(words);
    const drawing = () => page.querySelector('[aria-hidden=true]');
    const choose = (value?: string) => {
      fixture.componentRef.setInput('time', value);
      return waiting();
    };
    const press = async (name: string) => {
      [...page.querySelectorAll('button')].find((b) => words(b) === name)?.click();
      await settled(fixture);
    };
    return { fixture, page, words, says, rows, address, chosen, drawing, choose, press };
  };
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-15T12:00:00Z') }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('asks for twelve whole months, and shows the sum, the kilometres, the kinds and the months', async () => {
    const asked = server(json(car()), json(costs()));
    const { says, rows, chosen, address } = await show();
    expect(asked.map((r) => new URL(r.url)).map(({ pathname, search }) => pathname + search)).toEqual([
      `/garage/v1/cars/${car().carId}`,
      `/garage/v1/cars/${car().carId}/costs?from=2026-02-01&to=2027-01-15`,
    ]);
    expect(says('Family car')).toBe(true);
    expect(says('€912.00in the last 12 months'), 'the sum is one amount').toBe(true);
    expect(says('Over 6,080 km')).toBe(true);
    expect(says('Most: €612.00 in November 2026')).toBe(true);
    expect(rows('By kind')).toEqual([
      ['Repair', '€612.00'],
      ['Fuel', '€300.00'],
    ]);
    expect(rows('By month')).toEqual([
      ['January 2027', '€300.00'],
      ['December 2026', '€0.00'],
      ['November 2026', '€612.00'],
    ]);
    expect(chosen()).toEqual(['Last 12 months']);
    expect(address('Back to the car')).toBe(CAR);
  });

  it('1,500 cents for 100 km are €0.15 for each kilometre', async () => {
    server(json(car()), json(costs({ centsPer100Km: 1500 })));
    expect((await show()).says('€0.15 for each kilometre')).toBe(true);
  });

  it('shows the numbers of the service as they are, also when they do not add up', async () => {
    const odd = costs({
      totalCents: 100,
      byKind: [{ kind: 'FUEL', totalCents: 700 }],
      byMonth: [{ month: '2027-01', totalCents: 5000 }],
      kilometres: 3,
      centsPer100Km: 9900,
    });
    server(json(car()), json(odd));
    const { says, rows } = await show();
    expect(says('€1.00in the last 12 months')).toBe(true);
    expect(rows('By kind')).toEqual([['Fuel', '€7.00']]);
    expect(rows('By month')).toEqual([['January 2027', '€50.00']]);
    expect(says('€0.99 for each kilometre')).toBe(true);
  });

  it.each([
    [
      car(),
      'en',
      'The cost for each kilometre needs two different readings of the kilometres in this time. Note them with a fill or an expense.',
    ],
    [
      car(),
      'bg',
      'За цената на километър са нужни две различни показания на километража в този период. Запишете ги при зареждане или разход.',
    ],
    [ARCHIVED, 'en', 'The cost for each kilometre is not known: there are no two different readings'],
  ] as const)('without two readings it says what is missing, and no 0: %#', async (whose, language, text) => {
    server(json(whose), json(costs({ kilometres: undefined, centsPer100Km: undefined })));
    const { says } = await show({ language });
    expect(says(text)).toBe(true);
    expect(says('for each kilometre Over')).toBe(false);
    expect(says('0 km')).toBe(false);
    expect(says('€0.00 for')).toBe(false);
  });

  it('draws a bar for each month that cost something, hidden from a screen reader, which has the table', async () => {
    server(json(car()), json(costs()));
    const { drawing, rows, words } = await show();
    const heights = [...drawing()!.querySelectorAll<HTMLElement>('.place')].map(
      (place) => place.querySelector<HTMLElement>('.bar')?.style.height,
    );
    expect(heights).toEqual(['100%', undefined, expect.stringMatching(/^49\.0/)]);
    expect(words(drawing())).toBe('NDJ');
    expect(rows('By month')).toHaveLength(heights.length);
  });

  it('of two equal months the newest is the largest', async () => {
    const byMonth = ['2026-10', '2026-11', '2026-12'].map((month, i) => ({ month, totalCents: i < 2 ? 500 : 0 }));
    server(json(car()), json(costs({ byMonth })));
    expect((await show()).says('Most: €5.00 in November 2026')).toBe(true);
  });

  it('everything begins with the first month that cost something, and has years below the bars', async () => {
    const byMonth = Array.from({ length: 600 }, (_, i) => ({
      month: `${1978 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
      totalCents: i < 480 || i === 500 ? 0 : 1000 + i,
    }));
    const asked = server(json(car()), json(costs({ byMonth })));
    const { drawing, rows, words, says } = await show({ time: 'everything' });
    expect(new URL(asked[1]?.url ?? '').search).toBe('?from=1978-01-01&to=2027-12-31');
    const months = rows('By month');
    expect(months).toHaveLength(120);
    expect([months[0]?.[0], months[119]?.[0]]).toEqual(['December 2027', 'January 2018']);
    expect(months[99]).toEqual(['September 2019', '€0.00']);
    expect(drawing()!.querySelectorAll('.place')).toHaveLength(120);
    expect(words(drawing())).toBe('20182020202220242026');
    expect(says('in all')).toBe(true);
  });

  it.each([
    ['this-year', 'This year', '?from=2027-01-01&to=2027-12-31', 'in 2027'],
    ['last-year', 'Last year', '?from=2026-01-01&to=2026-12-31', 'in 2026'],
    ['everything', 'Everything', '?from=1978-01-01&to=2027-12-31', 'in all'],
    ['tomorrow', 'Last 12 months', '?from=2026-02-01&to=2027-01-15', 'in the last 12 months'],
  ])('the address chooses the time: %s', async (time, name, search, text) => {
    const asked = server(json(car()), json(costs()));
    const { chosen, says, address } = await show({ time });
    expect(new URL(asked[1]?.url ?? '').search).toBe(search);
    expect(chosen()).toEqual([name]);
    expect(says(`€912.00${text}`)).toBe(true);
    expect(address('Last 12 months')).toBe(`${CAR}/costs`);
    expect(address('Last year')).toBe(`${CAR}/costs?time=last-year`);
  });

  it('every kind has a name and leads to its entries', async () => {
    const wanted: Record<CostKind, [name: string, address: string]> = {
      INSURANCE: ['Insurance', CAR],
      INSPECTION: ['Inspection', CAR],
      VIGNETTE: ['Vignette', CAR],
      TAX: ['Tax', CAR],
      MAINTENANCE: ['Maintenance', `${CAR}/expenses?show=history`],
      REPAIR: ['Repair', `${CAR}/expenses?show=history`],
      TYRES: ['Tyres', `${CAR}/expenses?show=history`],
      PARKING: ['Parking', `${CAR}/expenses`],
      TOLL: ['Toll', `${CAR}/expenses`],
      WASH: ['Wash', `${CAR}/expenses`],
      FINE: ['Fine', `${CAR}/expenses`],
      OTHER: ['Other', `${CAR}/expenses`],
      FUEL: ['Fuel', `${CAR}/fuel`],
    };
    const byKind = (Object.keys(wanted) as CostKind[]).map((kind) => ({ kind, totalCents: 100 }));
    server(json(ARCHIVED), json(costs({ byKind })));
    const { page, words } = await show();
    expect([...page.querySelectorAll('td a')].map((a) => [words(a), a.getAttribute('href')])).toEqual(
      Object.values(wanted),
    );
  });

  it('a slow answer for the time before does not replace the new one', async () => {
    let late = (_answer: Response): void => undefined;
    const asked = server(
      json(car()),
      new Promise<Response>((done) => (late = done)),
      json(costs({ totalCents: 4200 })),
    );
    const { fixture, says, choose } = await show({ answered: false });
    await waiting();
    expect(says('Loading the costs')).toBe(true);
    await choose('last-year');
    expect(says('€42.00in 2026')).toBe(true);
    late(json(costs()));
    await settled(fixture);
    expect(says('€42.00in 2026')).toBe(true);
    expect(says('€912.00')).toBe(false);
    expect(asked).toHaveLength(3); // and the car is not asked for again
  });

  it('after another choice the old numbers go at once, and nothing looks empty', async () => {
    let reply = (_answer: Response): void => undefined;
    server(json(car()), json(costs()), new Promise<Response>((done) => (reply = done)));
    const { fixture, page, says, chosen, choose } = await show();
    await choose('this-year');
    expect(says('€912.00')).toBe(false);
    expect(page.querySelector('table')).toBeNull();
    expect(says('Loading the costs')).toBe(true);
    expect(says('Nothing was paid')).toBe(false);
    expect(says('Family car')).toBe(true);
    expect(chosen()).toEqual(['This year']);
    reply(json(NOTHING));
    await settled(fixture);
    expect(says('Nothing was paid in this time. Choose another time')).toBe(true);
  });

  it.each([
    [car(), undefined, 'en', 'Nothing was paid in this time. Choose another time, or note a fill or an expense.'],
    [car(), 'everything', 'en', 'Nothing was paid yet. Note a fill or an expense, or add a paper with its price.'],
    [ARCHIVED, undefined, 'en', 'This car has no costs in this time.'],
    [ARCHIVED, 'everything', 'bg', 'Тази кола няма разходи в този период.'],
  ])('when nothing was paid one sentence stands alone: %#', async (whose, time, language, text) => {
    server(json(whose), json(NOTHING));
    const { page, says, drawing, chosen } = await show({ time, language });
    expect(says(text)).toBe(true);
    expect(page.querySelector('table')).toBeNull();
    expect(drawing()).toBeNull();
    expect(chosen()).toHaveLength(1);
  });

  it('a failure does not look empty, is told once, and only what failed is asked again', async () => {
    const down = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
    const asked = server(down(), down(), json(car()), down(), json(costs()));
    const { page, says, chosen, press } = await show({ time: 'last-year' });
    expect(page.querySelectorAll('[role=alert]')).toHaveLength(1);
    expect(says('not available right now')).toBe(true);
    expect(says('Nothing was paid')).toBe(false);
    expect(chosen()).toEqual(['Last year']);
    await press('Try again');
    expect(page.querySelectorAll('[role=alert]')).toHaveLength(1);
    expect(says('Family car')).toBe(true);
    await press('Try again');
    expect(asked).toHaveLength(5);
    expect(says('€912.00')).toBe(true);
  });

  it('an unknown car does not exist, and trying again is not offered', async () => {
    const asked = server();
    const { page, says } = await show({ carId: 'my-car' });
    expect(asked).toHaveLength(0);
    expect(says('This car does not exist.')).toBe(true);
    expect(page.querySelector('button')).toBeNull();
  });

  it('speaks Bulgarian', async () => {
    server(json(car()), json(costs()));
    const { says, rows, words, drawing } = await show({ time: 'last-year', language: 'bg' });
    for (const text of [
      ...['Колко струва колата', '912,00 €за 2026 г.', '0,15 € на километър', 'За 6080 км'],
      'Най-много: 612,00 € през ноември 2026 г.',
    ])
      expect(says(text), text).toBe(true);
    expect(rows('По вид').map(([kind]) => kind)).toEqual(['Ремонт', 'Гориво']);
    expect(rows('По месеци')[0]).toEqual(['януари 2027 г.', '300,00 €']);
    expect(words(drawing())).toBe('НДЯ');
  });
});
