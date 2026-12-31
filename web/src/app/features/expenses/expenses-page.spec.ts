import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { car, expense, json, server, settled, surroundings } from '../../../testing/server';
import type { Expense } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import ExpensesPage from './expenses-page';

const LIST = `/cars/${car().carId}/expenses`;
const list = (expenses: Expense[], nextAfter?: string) => json({ expenses, nextAfter });
const PARKING = expense({
  expenseId: 'parking',
  kind: 'PARKING',
  title: 'Parking in the centre',
  spentOn: '2026-12-08',
  totalCents: 200,
  odometerKm: undefined,
  workshop: undefined,
});
const REPAIR = expense({
  expenseId: 'repair',
  kind: 'REPAIR',
  title: 'New "front" <b>brakes</b>',
  spentOn: '2026-11-19',
  totalCents: 24000,
  odometerKm: 82190,
});
/** Twenty of December, the newest first. */
const twenty = (from = 0) =>
  Array.from({ length: 20 }, (_, i) =>
    expense({ expenseId: `expense-${from + i}`, title: `Expense ${from + i}`, totalCents: 100 }),
  );

/** Until the page shows that it waits: `settled` would wait for the answer too. */
const waiting = async () => {
  for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done));
};

describe('ExpensesPage', () => {
  const show = async ({
    carId = car().carId,
    choice = undefined as string | undefined,
    language = 'en',
    answered = true,
  } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(ExpensesPage);
    fixture.componentRef.setInput('carId', carId);
    fixture.componentRef.setInput('show', choice);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const words = (element: Element | null | undefined) => element?.textContent.replace(/\s+/g, ' ').trim();
    const months = () => [...page.querySelectorAll('tbody tr.month')].map((row) => words(row));
    const titles = () => [...page.querySelectorAll('tbody .title')].map(words);
    const link = (text: string) => [...page.querySelectorAll('a')].find((a) => words(a) === text);
    const address = (text: string) => link(text)?.getAttribute('href');
    const chosen = () => [...page.querySelectorAll('nav [aria-current=page]')].map(words);
    const press = async (name: string) => {
      [...page.querySelectorAll('button')].find((b) => words(b) === name)?.click();
      await settled(fixture);
    };
    const choose = (value?: string) => {
      fixture.componentRef.setInput('show', value);
      return waiting();
    };
    return { fixture, page, words, months, titles, link, address, chosen, press, choose };
  };
  afterEach(() => vi.unstubAllGlobals());

  it('shows everything about an expense, by month with its sum, and leads to each', async () => {
    const asked = server(json(car()), list([expense({ note: 'The brakes\nare next' }), PARKING, REPAIR]));
    const { page, words, months, address, chosen } = await show();
    expect(asked.map((r) => new URL(r.url)).map(({ pathname, search }) => pathname + search)).toEqual([
      `/garage/v1/cars/${car().carId}`,
      `/garage/v1/cars/${car().carId}/expenses?history=false&size=20`,
    ]);
    expect(months()).toEqual(['December 2026Sum: €182.00', 'November 2026Sum: €240.00']);
    const [oil, parking] = [...page.querySelectorAll('tbody tr:not(.month)')];
    expect([...oil!.querySelectorAll('td')].slice(1).map(words)).toEqual([
      ...['18 December 2026', 'Example Garage', '83,250 km', '€180.00'],
    ]);
    expect(oil?.querySelector('.note')?.textContent).toBe('The brakes\nare next');
    expect([...oil!.querySelectorAll('p:not(.note)')].map(words)).toEqual([
      ...['Maintenance', '18 December 2026 · 83,250 km', 'Maintenance · Example Garage'],
    ]);
    // What is not known is left out, with its dot
    expect([...parking!.querySelectorAll('p')].map(words)).toEqual(['Parking', '8 December 2026', 'Parking']);
    expect(address('Oil and filters')).toBe(`${LIST}/${expense().expenseId}`);
    expect(address('Note an expense')).toBe(`${LIST}/new`);
    expect(address('Back to the car')).toBe(`/cars/${car().carId}`);
    expect(chosen()).toEqual(['All']);
    expect(page.textContent).toContain('Family car');
    expect(page.textContent).toContain('3 expenses');
  });

  it('a title with <b> and quotes is shown as it was typed', async () => {
    server(json(car()), list([REPAIR]));
    const { page, titles } = await show();
    expect(titles()).toEqual(['New "front" <b>brakes</b>']);
    expect(page.querySelector('td b')).toBeNull();
  });

  it('the service history asks for it, and every link leads back to it', async () => {
    const asked = server(json(car()), list([REPAIR]));
    const { address, chosen, page } = await show({ choice: 'history' });
    expect(new URL(asked[1]?.url ?? '').searchParams.get('history')).toBe('true');
    expect(chosen()).toEqual(['Service history']);
    expect(address(REPAIR.title)).toBe(`${LIST}/repair?show=history`);
    expect(address('Note an expense')).toBe(`${LIST}/new?show=history`);
    expect(address('All')).toBe(LIST);
    expect(address('Service history')).toBe(`${LIST}?show=history`);
    expect(page.textContent).toContain('1 expense');
  });

  it('any other word in the address is the list of all', async () => {
    const asked = server(json(car()), list([]));
    const { chosen } = await show({ choice: 'everything' });
    expect(new URL(asked[1]?.url ?? '').searchParams.get('history')).toBe('false');
    expect(chosen()).toEqual(['All']);
  });

  it('a slow answer for "All" does not replace the service history', async () => {
    let late = (_answer: Response): void => undefined;
    const asked = server(json(car()), new Promise<Response>((done) => (late = done)), list([REPAIR]));
    const { fixture, page, titles, choose } = await show({ answered: false });
    await waiting();
    expect(page.textContent).toContain('Loading the expenses');
    await choose('history');
    expect(titles()).toEqual([REPAIR.title]);
    late(list([PARKING]));
    await settled(fixture);
    expect(titles()).toEqual([REPAIR.title]);
    expect(asked).toHaveLength(3); // and the car is not asked for again
  });

  it('after the other choice the old rows go at once, and the choice stays', async () => {
    let reply = (_answer: Response): void => undefined;
    server(json(car()), list([PARKING]), new Promise<Response>((done) => (reply = done)));
    const { fixture, page, titles, chosen, choose } = await show();
    await choose('history');
    expect(titles()).toEqual([]);
    expect(chosen()).toEqual(['Service history']);
    expect(page.textContent).toContain('Loading the service history');
    expect(page.textContent).not.toContain('Nothing is here yet');
    reply(list([]));
    await settled(fixture);
    expect(page.textContent).toContain('Nothing is here yet. Note maintenance, a repair or tyres');
  });

  it('a late "Show more" does not reach the other list', async () => {
    let late = (_answer: Response): void => undefined;
    server(json(car()), list(twenty(), 'x'), new Promise<Response>((done) => (late = done)), list([REPAIR]));
    const { fixture, titles, press, choose } = await show();
    await press('Show more');
    await choose('history');
    late(list(twenty(20)));
    await settled(fixture);
    expect(titles()).toEqual([REPAIR.title]);
  });

  it('a month has a sum only when all of it is there', async () => {
    const asked = server(
      json(car()),
      list([...twenty().slice(0, 19), REPAIR], '2026-11-19_7'),
      list([expense({ expenseId: 'last', spentOn: '2026-11-02', totalCents: 1000 })]),
    );
    const { page, months, press } = await show({ choice: 'history' });
    expect(months()).toEqual(['December 2026Sum: €19.00', 'November 2026Not all shown yet']);
    expect(page.textContent).toContain('20 expenses');
    await press('Show more');
    const { searchParams } = new URL(asked[2]?.url ?? '');
    expect([searchParams.get('after'), searchParams.get('history')]).toEqual(['2026-11-19_7', 'true']);
    expect(months()).toEqual(['December 2026Sum: €19.00', 'November 2026Sum: €250.00']);
    expect(page.textContent).toContain('21 expenses');
    expect(page.textContent).not.toContain('Show more');
  });

  it('when more cannot be loaded the rows stay, and it can be tried again', async () => {
    server(json(car()), list(twenty(), 'x'), json({ code: 'SYSTEM_UNAVAILABLE' }, 503), list(twenty(20)));
    const { page, titles, press } = await show();
    await press('Show more');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('not available right now');
    expect(titles()).toHaveLength(20);
    await press('Try again');
    expect(titles()).toHaveLength(40);
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it.each([
    [undefined, 'en', 'There are no expenses yet. Note the next one: a repair, parking or a fine.'],
    ['history', 'bg', 'Тук още няма нищо. Запишете обслужване, ремонт или гуми'],
  ])('an empty list says what belongs here: %s', async (choice, language, text) => {
    server(json(car()), list([]));
    expect((await show({ choice, language })).page.textContent).toContain(text);
  });

  it('a failure does not look empty, is told once, and only what failed is asked again', async () => {
    const down = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
    const asked = server(down(), down(), json(car()), down(), list([REPAIR]));
    const { page, titles, chosen, address, press } = await show({ choice: 'history' });
    expect(page.querySelectorAll('[role=alert]')).toHaveLength(1);
    expect(page.textContent).toContain('not available right now');
    expect(page.textContent).not.toContain('Nothing is here yet');
    expect(address('Note an expense')).toBeUndefined();
    expect(chosen()).toEqual(['Service history']);
    await press('Try again');
    expect(page.querySelectorAll('[role=alert]')).toHaveLength(1);
    expect(address('Note an expense')).toBeDefined();
    await press('Try again');
    expect(asked).toHaveLength(5);
    expect(titles()).toEqual([REPAIR.title]);
  });

  it('an unknown car does not exist, and trying again is not offered', async () => {
    const asked = server();
    const { page, address } = await show({ carId: 'my-car' });
    expect(asked).toHaveLength(0);
    expect(page.textContent).toContain('This car does not exist.');
    expect(page.querySelector('button')).toBeNull();
    expect(address('Note an expense')).toBeUndefined();
  });

  it.each([
    [undefined, [PARKING], 'Parking in the centre'],
    [undefined, [], 'This car has no expenses.'],
    ['history', [], 'This car has no service history.'],
  ])('the expenses of an archived car can only be read: %#', async (choice, expenses, text) => {
    server(json(car({ archivedAt: '2026-12-30T10:00:00Z' })), list(expenses));
    const { page, address } = await show({ choice });
    expect(page.textContent).toContain(text);
    expect(address('Note an expense')).toBeUndefined();
    expect(page.querySelectorAll('table a')).toHaveLength(0);
  });

  it('speaks Bulgarian', async () => {
    server(json(car()), list([expense()]));
    const { months, page } = await show({ language: 'bg' });
    expect(months()).toEqual(['декември 2026 г.Общо: 180,00 €']);
    expect(page.textContent).toContain('Обслужване');
  });

  it.each([
    ['added', 'The expense was noted.'],
    ['changed', 'The changes are saved.'],
    ['deleted', 'The expense was deleted.'],
  ])('says what was done, until the other list is chosen: %s', async (done, text) => {
    server(json(car()), list([]), list([]));
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: 'cars/:carId/expenses', component: ExpensesPage }]);
    const harness = await RouterTestingHarness.create();
    await router.navigate(['/cars', car().carId, 'expenses'], { info: { expense: done } });
    await settled(harness.fixture);
    const says = () => harness.routeNativeElement?.querySelector('.done')?.textContent;
    expect(says()).toBe(text);
    await router.navigateByUrl(`${LIST}?show=history`);
    await settled(harness.fixture);
    expect(says()).toBe('');
  });
});
