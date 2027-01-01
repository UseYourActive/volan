import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { car, expense, json, nothing, paper, server as played, settled, surroundings } from '../../../testing/server';
import { Language } from '../../core/texts/language';
import CarPage from './car-page';

const OTHER = '4f0d6c1e-1111-4222-8333-444455556666';

describe('CarPage', () => {
  /** The sections ask by themselves; what they show is also in papers-section.spec, ends-next.spec and last-consumption.spec. */
  let papers: () => Response;
  let fills: () => Response;
  let expenses: () => Response;
  let cars: () => Response;
  const server = (...answers: Parameters<typeof played>) => {
    const asked = played(...answers);
    const others = fetch as unknown as (request: Request) => Promise<Response>;
    vi.stubGlobal('fetch', (request: Request) => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith('/papers')) return Promise.resolve(papers());
      if (pathname.endsWith('/expenses')) return Promise.resolve(expenses());
      if (pathname.endsWith('/cars')) return Promise.resolve(cars());
      return pathname.endsWith('/fills') ? Promise.resolve(fills()) : others(request);
    });
    return asked;
  };
  beforeEach(() => {
    papers = () => json({ papers: [] });
    fills = () => json({ fills: [] });
    expenses = () => json({ expenses: [] });
    cars = () => json({ cars: [car()] });
  });

  const show = async ({ carId = car().carId, answered = true } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const fixture = TestBed.createComponent(CarPage);
    fixture.componentRef.setInput('carId', carId);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const title = () => page.querySelector('h1')?.textContent?.trim();
    const facts = () =>
      [...page.querySelectorAll('dl > div')].map((d) => [...d.children].map((part) => part.textContent?.trim()));
    const link = (text: string) =>
      [...page.querySelectorAll('a')].find((a) => a.textContent?.trim() === text)?.getAttribute('href');
    const button = () =>
      [...page.querySelectorAll('button')].find((b) =>
        /^(Archive the car|Bring back)$/.test(b.textContent?.trim() ?? ''),
      );
    const press = async () => {
      button()?.click();
      await settled(fixture);
    };
    /** What the person answers to the question. Escape closes it without an answer. */
    const says = (sure: boolean | undefined) =>
      vi.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({ afterClosed: () => of(sure) } as never);
    return { fixture, page, title, facts, link, button, press, says };
  };
  const ARCHIVED = car({ archivedAt: '2026-05-02T10:00:00Z' });
  afterEach(() => vi.unstubAllGlobals());

  it('archives a car after a yes, and offers to bring it back', async () => {
    const asked = server(json(car()), json(ARCHIVED));
    const { page, link, button, press, says } = await show();
    expect(button()?.textContent?.trim()).toBe('Archive the car');
    const question = says(true);
    await press();
    expect(question.mock.calls[0]?.[1]?.data).toMatchObject({ title: 'Archive this car?', yes: 'Archive the car' });
    expect(asked[1]?.method).toBe('PUT');
    expect(new URL(asked[1]?.url ?? '').pathname).toBe(`/garage/v1/cars/${car().carId}/archive`);
    expect(page.querySelector('[role=status]')?.textContent).toContain('The car is archived.');
    expect(page.textContent).toContain('Archived on 2 May 2026');
    expect(button()?.textContent?.trim()).toBe('Bring back');
    expect(link('Change the car')).toBeUndefined();
  });

  it.each([false, undefined])('without a yes nothing is sent: %s', async (answer) => {
    const asked = server(json(car()));
    const { button, press, says } = await show();
    says(answer);
    await press();
    expect(asked).toHaveLength(1);
    expect(button()?.textContent?.trim()).toBe('Archive the car');
  });

  it('brings an archived car back without a question', async () => {
    const asked = server(json(ARCHIVED), nothing());
    const { page, link, button, press, says } = await show();
    expect(link('Change the car')).toBeUndefined();
    const question = says(false);
    await press();
    expect(question).not.toHaveBeenCalled();
    expect(asked[1]?.method).toBe('DELETE');
    expect(page.textContent).toContain('The car is back in your list.');
    expect(page.textContent).not.toContain('Archived on');
    expect(button()?.textContent?.trim()).toBe('Archive the car');
    expect(link('Change the car')).toBeDefined();
  });

  it('an archived car with only a name is not asked to be changed', async () => {
    server(json({ ...ARCHIVED, plate: undefined }));
    const { page } = await show();
    expect(page.textContent).toContain('Archived on');
    expect(page.textContent).not.toContain('Only the name');
  });

  it('a refusal is shown, and the car stays as it was', async () => {
    server(json(car()), json({ code: 'SYSTEM_UNAVAILABLE' }, 503));
    const { page, button, press, says } = await show();
    says(true);
    await press();
    expect(page.textContent).toContain('not available right now');
    expect(button()?.textContent?.trim()).toBe('Archive the car');
    expect(button()?.getAttribute('aria-disabled')).not.toBe('true');
  });

  it('works once at a time, and a late answer says nothing about another car', async () => {
    let late = (_answer: Response): void => undefined;
    const asked = server(
      json(ARCHIVED),
      new Promise<Response>((done) => (late = done)),
      json(car({ carId: OTHER, name: 'Old van', archivedAt: ARCHIVED.archivedAt })),
    );
    const { fixture, page, title, button, press } = await show();
    await press();
    await press();
    expect(asked).toHaveLength(2);
    expect(button()?.getAttribute('aria-disabled')).toBe('true');
    fixture.componentRef.setInput('carId', OTHER);
    await settled(fixture);
    late(nothing());
    await settled(fixture);
    expect(title()).toBe('Old van');
    expect(page.textContent).not.toContain('is back');
    expect(button()?.textContent?.trim()).toBe('Bring back');
  });

  it('shows everything known, and leads to the form and to the list', async () => {
    const asked = server(json(car({ make: 'Toyota', model: 'Corolla', year: 2015, fuel: 'PETROL' })));
    const { title, facts, link } = await show();
    expect(new URL(asked[0]?.url ?? '').pathname).toBe(`/garage/v1/cars/${car().carId}`);
    expect(title()).toBe('Family car');
    expect(facts()).toEqual([
      ['Number plate', 'TEST 001'],
      ['Make', 'Toyota'],
      ['Model', 'Corolla'],
      ['Year', '2015'],
      ['Fuel', 'Petrol'],
    ]);
    expect(link('Change the car')).toBe(`/cars/${car().carId}/edit`);
    expect(link('All cars')).toBe('/cars');
  });

  it.each([undefined, null])('leaves out the labels of what is not known: %s', async (none) => {
    server(json({ ...car(), make: none, model: none, year: none, fuel: none }));
    const { facts } = await show();
    expect(facts()).toEqual([['Number plate', 'TEST 001']]);
  });

  it('says so when only the name is known', async () => {
    server(json(car({ plate: undefined })));
    const { page, facts } = await show();
    expect(facts()).toEqual([]);
    expect(page.textContent).toContain('Only the name is known so far.');
  });

  it('says that the car is coming until the server answered', async () => {
    let reply = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (reply = done)));
    const { fixture, page, title, link } = await show({ answered: false });
    expect(title()).toBe('Car');
    expect(page.textContent).toContain('Loading the car');
    expect(page.textContent).not.toContain('Only the name');
    expect(link('Change the car')).toBeUndefined();
    reply(json(car()));
    await settled(fixture);
    expect(title()).toBe('Family car');
  });

  it('a foreign or unknown car does not exist, and trying again is not offered', async () => {
    server(json({ code: 'CAR_NOT_FOUND', requestId: 'complaint-4711' }, 404));
    const { page, title, link } = await show();
    expect(title()).toBe('Car');
    expect(page.textContent).toContain('This car does not exist.');
    expect(page.textContent).toContain('complaint-4711');
    expect(page.querySelector('button')).toBeNull();
    expect(link('Change the car')).toBeUndefined();
  });

  it('an address that is no number of a car says the same, without a question', async () => {
    const asked = server();
    const { page } = await show({ carId: 'my-car' });
    expect(asked).toHaveLength(0);
    expect(page.textContent).toContain('This car does not exist.');
  });

  it('any other failure can be repeated', async () => {
    server(json({ code: 'SYSTEM_UNAVAILABLE' }, 503), json(car()));
    const { fixture, page, title } = await show();
    expect(page.textContent).toContain('not available right now');
    page.querySelector('button')?.click();
    await settled(fixture);
    expect(title()).toBe('Family car');
  });

  it('shows the car of the address, also when the answer about the one before comes late', async () => {
    let late = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (late = done)), json(car({ carId: OTHER, name: 'Old van' })));
    const { fixture, title } = await show({ answered: false });
    fixture.componentRef.setInput('carId', OTHER);
    fixture.detectChanges();
    late(json(car()));
    await settled(fixture);
    expect(title()).toBe('Old van');
  });

  it('papers that cannot be read do not take away the car', async () => {
    papers = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
    server(json(car()));
    const { page, title, facts, link, button } = await show();
    expect(page.querySelector('app-papers-section [role=alert]')?.textContent).toContain('not available right now');
    expect(page.textContent).not.toContain('There are no papers');
    expect(title()).toBe('Family car');
    expect(facts()).toEqual([['Number plate', 'TEST 001']]);
    expect(link('Change the car')).toBeDefined();
    expect(button()?.textContent?.trim()).toBe('Archive the car');
  });

  it('leads to the fills, and fills that cannot be read do not take away the car', async () => {
    fills = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
    server(json(car()));
    const { page, title, link } = await show();
    expect(link('Fuel and consumption')).toBe(`/cars/${car().carId}/fuel`);
    expect(page.querySelector('app-last-consumption [role=alert]')?.textContent).toContain('not available right now');
    expect(title()).toBe('Family car');
  });

  it('leads to the expenses, also of an archived car', async () => {
    server(json(ARCHIVED));
    const { link } = await show();
    expect(link('Expenses and service history')).toBe(`/cars/${car().carId}/expenses`);
  });

  it('leads to what the car costs, also of an archived car', async () => {
    server(json(ARCHIVED));
    const { link } = await show();
    expect(link('What the car costs')).toBe(`/cars/${car().carId}/costs`);
  });

  it('archiving the car takes the buttons away from its papers', async () => {
    server(json(car()), json(ARCHIVED));
    const { page, link, press, says } = await show();
    expect(link('Add a tax')).toBe(`/cars/${car().carId}/papers/new?kind=TAX`);
    says(true);
    await press();
    expect(page.querySelectorAll('app-papers-section :is(a, button)')).toHaveLength(0);
  });

  it('says once that the changes are saved, and not about another car', async () => {
    server(json(car()), json(car({ carId: OTHER })), json(car()));
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: 'cars/:carId', component: CarPage }]);
    const harness = await RouterTestingHarness.create();
    const visit = async (carId: string, info?: object) => {
      await router.navigate(['/cars', carId], { info });
      await settled(harness.fixture);
      return (harness.routeNativeElement as HTMLElement).textContent;
    };
    expect(await visit(car().carId, { saved: true })).toContain('The changes are saved.');
    expect(await visit(OTHER)).not.toContain('are saved');
    expect(await visit(car().carId)).not.toContain('are saved');
  });

  it.each([
    ['paperAdded', 'The paper was added.'],
    ['paperDeleted', 'The paper was deleted.'],
  ])('says what was done with a paper: %s', async (paper, text) => {
    server(json(car()));
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: 'cars/:carId', component: CarPage }]);
    const harness = await RouterTestingHarness.create();
    await router.navigate(['/cars', car().carId], { info: { paper } });
    await settled(harness.fixture);
    expect(harness.routeNativeElement?.querySelector('[role=status]')?.textContent).toBe(text);
  });

  it('papers that cannot be read: nothing above says that there are none or that nothing ends', async () => {
    papers = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
    server(json(car()));
    const { page } = await show();
    const above = page.querySelector('app-ends-next');
    expect(above?.textContent).toContain('it is not known what ends next');
    expect(above?.textContent).not.toMatch(/Nothing ends|Add/);
    expect(page.querySelector('app-year-line')).toBeNull();
    papers = () => json({ papers: [paper()] });
    page.querySelector<HTMLButtonElement>('app-papers-section button')?.click();
    await settled(TestBed.inject(ApplicationRef));
    expect(above?.textContent).toContain('until the insurance ends');
  });

  it('asks for the papers once, for the number, the line and the rows', async () => {
    let asked = 0;
    papers = () => {
      asked++;
      return json({ papers: [paper()] });
    };
    server(json(car()));
    const { page } = await show();
    expect(page.querySelectorAll('app-year-line .name')).toHaveLength(1);
    expect(page.querySelector('app-papers-section li')?.textContent).toContain('31 March 2027');
    expect(asked).toBe(1);
  });

  const choice = (page: HTMLElement) =>
    [...page.querySelectorAll('nav a')].map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
      a.getAttribute('aria-current'),
    ]);

  it('offers the other cars when there are several, and marks the open one', async () => {
    cars = () => json({ cars: [car({ carId: OTHER, name: 'Old van' }), car({ name: 'A name from before' })] });
    server(json(car()));
    const { page } = await show();
    expect(choice(page)).toEqual([
      ['Old van', `/cars/${OTHER}`, null],
      ['Family car', `/cars/${car().carId}`, 'page'],
      ['All cars', '/cars', null],
    ]);
  });

  it('an open car that is none of the newest stands in front of them', async () => {
    cars = () =>
      json({ cars: [1, 2, 3].map((i) => car({ carId: OTHER.replace(/^4/, `${4 + i}`), name: `Van ${i}` })) });
    server(json(car()));
    const { page } = await show();
    expect(choice(page).map(([name]) => name)).toEqual(['Family car', 'Van 1', 'Van 2', 'All cars']);
  });

  it.each([
    ['one car', () => json({ cars: [car()] })],
    ['cars that cannot be read', () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503)],
  ])('without a choice there is only the way to all cars: %s', async (_, answer) => {
    cars = answer;
    server(json(car()));
    const { page, title } = await show();
    expect(choice(page)).toEqual([['All cars', '/cars', null]]);
    expect(title()).toBe('Family car');
  });

  const lastExpenses = (page: HTMLElement) =>
    page.querySelector('app-last-expenses')?.textContent?.replace(/\s+/g, ' ').trim();

  it('shows the last expenses', async () => {
    expenses = () => json({ expenses: [expense()] });
    server(json(car()));
    const { page } = await show();
    expect(lastExpenses(page)).toBe('Last expensesOil and filters18 December 2026€180.00Expenses and service history');
  });

  it('no expenses and expenses that cannot be read are two things', async () => {
    server(json(car()), json(car()));
    const { page } = await show();
    expect(lastExpenses(page)).toContain('No expenses noted yet');
    TestBed.resetTestingModule();
    expenses = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
    const failed = await show();
    expect(lastExpenses(failed.page)).toContain('not available right now');
    expect(lastExpenses(failed.page)).not.toContain('No expenses');
    expect(failed.title()).toBe('Family car');
  });
});
