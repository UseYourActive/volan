import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { car, fill, json, server, settled, surroundings } from '../../../testing/server';
import type { Fill, Fuel } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import FuelPage from './fuel-page';

const OTHER = '4f0d6c1e-1111-4222-8333-444455556666';
const PETROL = car({ fuel: 'PETROL' });
const list = (fills: Fill[], nextAfter?: string) => json({ fills, nextAfter });
/** Twenty of them, the newest first. */
const twenty = (from = 0) =>
  Array.from({ length: 20 }, (_, i) =>
    fill({ fillId: `fill-${from + i}`, odometerKm: 84650 - from - i, consumptionPer100Km: 6000 }),
  );

describe('FuelPage', () => {
  const show = async ({ carId = car().carId, language = 'en', answered = true } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(FuelPage);
    fixture.componentRef.setInput('carId', carId);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const words = (element: Element) => element.textContent.replace(/\s+/g, ' ').trim();
    /** Of each row the day with its fuel, then the four values. */
    const rows = () =>
      [...page.querySelectorAll('tbody tr')].map((row) => {
        const [day, ...values] = [...row.querySelectorAll('td')];
        return [...(day?.querySelectorAll('a, p:not(.narrow)') ?? []), ...values].map(words);
      });
    const link = (text: string) => [...page.querySelectorAll('a')].find((a) => words(a) === text)?.getAttribute('href');
    const press = async (name: string) => {
      [...page.querySelectorAll('button')].find((b) => words(b) === name)?.click();
      await settled(fixture);
    };
    return { fixture, page, words, rows, link, press };
  };
  afterEach(() => vi.unstubAllGlobals());

  it('shows day, kilometres, amount, price and consumption, and leads to each fill', async () => {
    const asked = server(json(PETROL), list([fill({ consumptionPer100Km: 6249 })]));
    const { page, words, rows, link } = await show();
    expect(asked.map((r) => new URL(r.url).pathname)).toEqual([
      `/garage/v1/cars/${car().carId}`,
      `/garage/v1/cars/${car().carId}/fills`,
    ]);
    expect(rows()).toEqual([['28 December 2026', '84,650 km', '45.50 l', '€62.40', '6.2 l/100 km']]);
    expect(words(page.querySelector('.narrow')!)).toBe('84,650 km · 45.50 l · €62.40');
    expect(link('28 December 2026')).toBe(`/cars/${car().carId}/fuel/${fill().fillId}`);
    expect(link('Note a fill')).toBe(`/cars/${car().carId}/fuel/new`);
    expect(link('Back to the car')).toBe(`/cars/${car().carId}`);
    expect(page.textContent).toContain('Family car');
    expect(page.textContent).toContain('1 fill');
  });

  it.each<[Fuel, string, string, string]>([
    ['ELECTRIC', 'en', '45.50 kWh', '17.4 kWh/100 km'],
    ['ELECTRIC', 'bg', '45,50 kWh', '17,4 kWh/100 км'],
    ['CNG', 'en', '45.50 kg', '17.4 kg/100 km'],
    ['CNG', 'bg', '45,50 кг', '17,4 кг/100 км'],
    ['DIESEL', 'bg', '45,50 л', '17,4 л/100 км'],
    ['LPG', 'en', '45.50 l', '17.4 l/100 km'],
  ])('%s has its own unit: %s', async (fuel, language, amount, consumption) => {
    server(json(car({ fuel })), list([fill({ fuel, consumptionPer100Km: 17400 })]));
    const { rows } = await show({ language });
    expect(rows()[0]?.[2]).toBe(amount);
    expect(rows()[0]?.[4]).toBe(consumption);
  });

  it('names the fuel only when it is not the one of the car', async () => {
    server(json(PETROL), list([fill({ fuel: 'LPG' }), fill({ fillId: 'b' })]));
    const { rows } = await show();
    expect(rows().map((row) => row.slice(0, -4))).toEqual([['28 December 2026', 'LPG'], ['28 December 2026']]);
  });

  it.each([
    ['en', ['Not filled up', 'A fill before is missing', 'No kilometres in between', 'First full tank']],
    ['bg', ['Не е заредено догоре', 'Липсва предишно зареждане', 'Няма километри между тях', 'Първо пълно зареждане']],
  ])('a fill without a consumption says why, never 0: %s', async (language, texts) => {
    server(
      json(PETROL),
      list([
        fill({ fillId: 'a', full: false }),
        fill({ fillId: 'b', missedBefore: true }),
        fill({ fillId: 'c', odometerKm: 84000 }),
        fill({ fillId: 'd', odometerKm: 84000 }),
      ]),
    );
    const { rows } = await show({ language });
    expect(rows().map((row) => row.at(-1))).toEqual(texts);
  });

  it('shows twenty more on request, and then knows why the last one had no consumption', async () => {
    const unknown = { ...fill({ fillId: 'fill-19', odometerKm: 84000 }) };
    const asked = server(
      json(PETROL),
      list([...twenty().slice(0, 19), unknown], '2026-12-28_84000_7'),
      list([fill({ fillId: 'oldest', odometerKm: 84000 })]),
    );
    const { page, rows, press } = await show();
    expect(new URL(asked[1]?.url ?? '').search).toBe('?size=20');
    expect(page.textContent).toContain('20 fills');
    expect(rows()[19]?.at(-1)).toBe('Cannot be calculated');
    await press('Show more');
    expect(new URL(asked[2]?.url ?? '').searchParams.get('after')).toBe('2026-12-28_84000_7');
    expect(page.textContent).toContain('21 fills');
    expect(rows()[19]?.at(-1)).toBe('No kilometres in between');
    expect(rows()[20]?.at(-1)).toBe('First full tank');
    expect(page.textContent).not.toContain('Show more');
  });

  it('when more cannot be loaded the rows stay, and it can be tried again', async () => {
    server(json(PETROL), list(twenty(), 'x'), json({ code: 'SYSTEM_UNAVAILABLE' }, 503), list(twenty(20)));
    const { page, rows, press } = await show();
    await press('Show more');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('not available right now');
    expect(rows()).toHaveLength(20);
    await press('Try again');
    expect(rows()).toHaveLength(40);
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it('says that there are none only after the server said so', async () => {
    let reply = (_answer: Response): void => undefined;
    server(json(PETROL), new Promise<Response>((done) => (reply = done)));
    const { fixture, page } = await show({ answered: false });
    expect(page.textContent).toContain('Loading the fills');
    expect(page.textContent).not.toContain('no fills');
    reply(list([]));
    await settled(fixture);
    expect(page.textContent).toContain('There are no fills yet. Note the next one at the pump.');
  });

  it('a failure is no empty list, and can be repeated', async () => {
    server(json(PETROL), json({ code: 'SYSTEM_UNAVAILABLE' }, 503), json(PETROL), list([fill()]));
    const { page, rows, press } = await show();
    expect(page.textContent).toContain('not available right now');
    expect(page.textContent).not.toContain('no fills');
    await press('Try again');
    expect(rows()).toHaveLength(1);
  });

  it('an unknown car does not exist, and trying again is not offered', async () => {
    const asked = server();
    const { page, link } = await show({ carId: 'my-car' });
    expect(asked).toHaveLength(0);
    expect(page.textContent).toContain('This car does not exist.');
    expect(page.querySelector('button')).toBeNull();
    expect(link('Note a fill')).toBeUndefined();
  });

  it.each([
    [[fill()], '28 December 2026'],
    [[], 'This car has no fills.'],
  ])('the fills of an archived car can only be read: %#', async (fills, text) => {
    server(json({ ...PETROL, archivedAt: '2026-12-30T10:00:00Z' }), list(fills));
    const { page, link } = await show();
    expect(page.textContent).toContain(text);
    expect(link('Note a fill')).toBeUndefined();
    expect(page.querySelectorAll('table a')).toHaveLength(0);
  });

  it('a late page of one car does not reach the list of another', async () => {
    let late = (_answer: Response): void => undefined;
    server(
      json(PETROL),
      list(twenty(), 'x'),
      new Promise<Response>((done) => (late = done)),
      json(car({ carId: OTHER, name: 'Old van', fuel: 'PETROL' })),
      list([fill({ fillId: 'other' })]),
    );
    const { fixture, page, rows, press } = await show();
    await press('Show more');
    fixture.componentRef.setInput('carId', OTHER);
    await settled(fixture);
    late(list(twenty(20)));
    await settled(fixture);
    expect(page.textContent).toContain('Old van');
    expect(rows()).toHaveLength(1);
  });

  it.each([
    ['added', 'The fill was noted.'],
    ['changed', 'The changes are saved.'],
    ['deleted', 'The fill was deleted.'],
  ])('says what was done: %s', async (done, text) => {
    server(json(PETROL), list([]));
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: 'cars/:carId/fuel', component: FuelPage }]);
    const harness = await RouterTestingHarness.create();
    await router.navigate(['/cars', car().carId, 'fuel'], { info: { fill: done } });
    await settled(harness.fixture);
    expect(harness.routeNativeElement?.querySelector('[role=status]')?.textContent).toBe(text);
  });
});
