import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { car, deadline, json, nothing, reminder, settled, surroundings } from '../../../testing/server';
import { answer, Api, type Reminder } from '../../core/api/api';
import { SignIn, type SignInState } from '../../core/sign-in/sign-in';
import { Language } from '../../core/texts/language';
import DeadlinesPage from './deadlines-page';
import { Reminders } from './reminders';

const TAX = reminder({
  reminderId: 'tax',
  paperId: 'paper-of-tax',
  kind: 'TAX',
  reason: 'PAYMENT',
  validUntil: '2027-10-31',
  dueOn: '2027-01-01',
  daysLeft: 1,
});
const TWO = [TAX, reminder()];
const LIST = 'GET reminders';
const SEEN = 'PUT reminders/tax/seen';
const PAID = `PUT cars/${car().carId}/papers/paper-of-tax/payments/2027-01-01`;
const FAILS = () => json({ code: 'SYSTEM_UNAVAILABLE', requestId: 'made-up-7', detail: 'java.lang' }, 503);

describe('RemindersSection', () => {
  const state = signal<SignInState>('signed-in');
  const signIn = { state, tokenForCall: () => Promise.resolve('token'), expire: vi.fn() };

  /** Each call gets its next answer, and the last one again and again. */
  const show = async (answers: Record<string, (() => Response | Promise<Response>)[]>, language = 'en') => {
    const asked: string[] = [];
    const bodies: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        const call = `${request.method} ${new URL(request.url).pathname.replace('/garage/v1/', '')}`;
        asked.push(call);
        if (request.method === 'PUT') bodies.push(await request.clone().text());
        if (call === 'GET deadlines')
          return json({ papers: [deadline()], cars: [{ carId: car().carId, name: 'Family car', missing: [] }] });
        const [next, ...later] = answers[call] ?? [];
        if (!next) throw new Error(`Nobody expected ${call}`);
        if (later.length) answers[call] = later;
        return next();
      }),
    );
    TestBed.configureTestingModule({ providers: [surroundings, { provide: SignIn, useValue: signIn }] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(DeadlinesPage);
    document.body.append(fixture.nativeElement as HTMLElement);
    fixture.autoDetectChanges();
    await drawn();
    const page = fixture.nativeElement as HTMLElement;
    /** What stands in different parts is read apart. */
    const plain = (e: Element | null | undefined) => {
      const parts = e && document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      const words: string[] = [];
      while (parts?.nextNode()) words.push(parts.currentNode.textContent?.trim() ?? '');
      return words.filter(Boolean).join(' ');
    };
    return {
      page,
      bodies,
      items: () => [...page.querySelectorAll('li')].map((li) => plain(li.querySelector('.words'))),
      said: () => plain(page),
      alert: () => plain(page.querySelector('[role=alert]')),
      count: () => TestBed.inject(Reminders).open().length,
      times: (call: string) => asked.filter((one) => one === call).length,
      named: (name: string) =>
        [...page.querySelectorAll<HTMLElement>('button, a')].find((e) => e.getAttribute('aria-label') === name),
      button: (text: string) => [...page.querySelectorAll('button')].find((b) => plain(b) === text),
      press: async (element: HTMLElement | undefined) => {
        if (!element) throw new Error('nothing to press');
        element.focus();
        element.click();
        await drawn();
      },
    };
  };
  /** Everything that was answered is drawn; for something else that is still on its way `settled` alone would wait. */
  const drawn = () => settled({ whenStable: () => Promise.resolve() });
  const list =
    (...reminders: Reminder[]) =>
    () =>
      json({ reminders });
  const at = (time: string) => vi.useFakeTimers({ now: new Date(time), toFake: ['Date'] });
  const shown = (visible: DocumentVisibilityState) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visible);
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const SEEN_TAX = 'Seen: Tax, Family car, 1 January 2027';
  const PAID_TAX = 'Paid: Tax, Family car, 1 January 2027';

  beforeEach(() => state.set('signed-in'));
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it('shows two open ones above what ends next, the soonest first, each with what can be done', async () => {
    const { page, items, named, count } = await show({ [LIST]: [list(...TWO)] });
    expect(items()).toEqual([
      'Tax, Family car Payment due Soon, tomorrow 1 January 2027',
      'Insurance, Family car Soon, in 7 days 7 January 2027',
    ]);
    expect(count()).toBe(2);
    expect([...page.querySelectorAll('h1, h2')].map((h) => h.textContent)).toEqual([
      'Reminders',
      'What ends next',
      'Your cars',
    ]);
    expect(named(PAID_TAX)?.textContent.trim()).toBe('Paid');
    expect(named('Renew the insurance: Family car')?.getAttribute('href')).toBe(
      `/cars/${car().carId}/papers/new?kind=INSURANCE&from=2027-01-08`,
    );
    expect(named('Add the next tax: Family car'), 'a part is not renewed').toBeUndefined();
  });

  it('a tax without parts leads to the form for the next year', async () => {
    const { named } = await show({ [LIST]: [list({ ...TAX, reason: 'END', validUntil: '2027-01-01' })] });
    expect(named('Add the next tax: Family car')?.getAttribute('href')).toContain('kind=TAX&from=2028-01-01');
  });

  it('speaks Bulgarian', async () => {
    const { items, named, said } = await show({ [LIST]: [list(...TWO)] }, 'bg');
    expect(said()).toContain('Напомняния');
    expect(items()[0]).toBe('Данък, Family car Дължима вноска Скоро, утре 1 януари 2027 г.');
    expect(named('Видяно: Данък, Family car, 1 януари 2027 г.')).toBeDefined();
    expect(named('Платена: Данък, Family car, 1 януари 2027 г.')).toBeDefined();
  });

  it('"Seen" takes one away without loading again, says so, and keeps the focus on the page', async () => {
    const { page, items, count, press, named, times, said } = await show({ [LIST]: [list(...TWO)], [SEEN]: [nothing] });
    await press(named(SEEN_TAX));
    expect(items()).toEqual(['Insurance, Family car Soon, in 7 days 7 January 2027']);
    expect(count()).toBe(1);
    expect([times(SEEN), times(LIST), times('GET deadlines')]).toEqual([1, 1, 1]);
    expect(said()).toContain('Marked as seen: Tax, Family car, 1 January 2027');
    expect(document.activeElement).toBe(page.querySelector('.message'));
  });

  it.each([
    ['en', SEEN_TAX, 'This reminder does not exist any more.'],
    ['bg', 'Видяно: Данък, Family car, 1 януари 2027 г.', 'Това напомняне вече не съществува.'],
  ])('%s: a refused "Seen" leaves it there and says why', async (language, name, why) => {
    const { items, press, named, alert } = await show(
      { [LIST]: [list(...TWO)], [SEEN]: [() => json({ code: 'REMINDER_NOT_FOUND' }, 404)] },
      language,
    );
    await press(named(name));
    expect(items()).toHaveLength(2);
    expect(alert()).toContain(why);
  });

  it('while "Seen" is on its way its buttons are off, and a second press sends nothing', async () => {
    let letGo = (_: Response): void => undefined;
    const held = () => new Promise<Response>((done) => (letGo = done));
    const { press, named, times, items } = await show({ [LIST]: [list(...TWO)], [SEEN]: [held] });
    await press(named(SEEN_TAX));
    await press(named(SEEN_TAX));
    expect(times(SEEN)).toBe(1);
    expect(named(PAID_TAX)?.getAttribute('aria-disabled')).toBe('true');
    letGo(nothing());
    await drawn();
    expect(items()).toHaveLength(1);
  });

  it('"Paid" marks the part, takes the reminder away, and what ends next is asked for again', async () => {
    const { items, press, named, times, bodies, said } = await show({
      [LIST]: [list(...TWO), list(reminder())],
      [PAID]: [() => json({})],
    });
    await press(named(PAID_TAX));
    expect(bodies).toEqual(['{"paid":true}']);
    expect(items()).toEqual(['Insurance, Family car Soon, in 7 days 7 January 2027']);
    expect(said()).toContain('Marked as paid: Tax, Family car, 1 January 2027');
    expect(times('GET deadlines')).toBe(2);
  });

  it('a refused "Paid" leaves it there and says why', async () => {
    const { items, press, named, alert, times } = await show({
      [LIST]: [list(...TWO)],
      [PAID]: [() => json({ code: 'CAR_ARCHIVED' }, 409)],
    });
    await press(named(PAID_TAX));
    expect(items()).toHaveLength(2);
    expect(alert()).toContain('archived');
    expect([times(LIST), times('GET deadlines')]).toEqual([1, 1]);
  });

  it('without any there is nothing in their place', async () => {
    const { page, said, count } = await show({ [LIST]: [list()] });
    expect(said()).toMatch(/^What ends next/);
    expect(said()).not.toContain('eminder');
    expect(page.querySelector('li')).toBeNull();
    expect(count()).toBe(0);
  });

  it('a failure is no empty list: the page says so, still shows what ends next, and can try again', async () => {
    const { items, said, alert, press, button } = await show({ [LIST]: [FAILS, list(...TWO)] });
    expect(said()).toContain('The reminders could not be read, so there may be some that you do not see here.');
    expect(alert()).toContain('not available right now');
    expect(said()).toContain('90 days until the insurance ends');
    expect(said()).not.toContain('java');
    await press(button('Try again'));
    expect(items()).toHaveLength(2);
    expect(alert()).toBe('');
  });

  it('until the first answer nothing is shown that would move down afterwards', async () => {
    let letGo = (_: Response): void => undefined;
    const { said, items } = await show({ [LIST]: [() => new Promise<Response>((done) => (letGo = done))] });
    expect(said()).toBe('What ends next Loading what ends next');
    letGo(json({ reminders: TWO }));
    await drawn();
    expect(items()).toHaveLength(2);
    expect(said()).toContain('90 days until the insurance ends');
  });

  it('shows five, and more on request', async () => {
    const seven = Array.from({ length: 7 }, (_, i) => reminder({ reminderId: `made-up ${i}` }));
    const { items, said, press, button } = await show({ [LIST]: [list(...seven)] });
    expect(items()).toHaveLength(5);
    expect(said()).toContain('5 of 7 reminders');
    await press(button('Show more reminders'));
    expect(items()).toHaveLength(7);
    expect(button('Show more reminders')).toBeUndefined();
  });

  it('coming back after a minute reads again; ten changes of the tab within a minute read once', async () => {
    at('2026-12-31T10:00:00Z');
    const { times, items } = await show({ [LIST]: [list(...TWO), list()] });
    const comeBack = async () => {
      shown('hidden');
      shown('visible');
      await drawn();
    };
    for (let i = 0; i < 10; i++) await comeBack();
    at('2026-12-31T10:00:59.999Z');
    await comeBack();
    expect(times(LIST)).toBe(1);
    at('2026-12-31T10:01:01Z');
    shown('hidden');
    await drawn();
    expect(times(LIST), 'nobody looks').toBe(1);
    for (let i = 0; i < 10; i++) await comeBack();
    expect(times(LIST)).toBe(2);
    expect(items()).toEqual([]);
  });

  it('an answer that was on its way when one was seen does not bring it back', async () => {
    at('2026-12-31T10:00:00Z');
    let late = (_: Response): void => undefined;
    const { press, named, items, times } = await show({
      [LIST]: [list(...TWO), () => new Promise<Response>((done) => (late = done)), list(reminder())],
      [SEEN]: [nothing],
    });
    at('2026-12-31T10:02:00Z');
    shown('visible');
    await drawn();
    await press(named(SEEN_TAX));
    late(json({ reminders: TWO }));
    await drawn();
    expect(items()).toHaveLength(1);
    expect(times(LIST)).toBe(3);
  });

  it('a paper that was changed here is asked about again, a fill is not', async () => {
    const paper = `cars/${car().carId}/papers/made-up`;
    const fill = `cars/${car().carId}/fills/made-up`;
    const { times, items } = await show({
      [LIST]: [list(...TWO), list()],
      [`DELETE ${paper}`]: [nothing],
      [`DELETE ${fill}`]: [nothing],
    });
    const { garage } = TestBed.inject(Api);
    const path = { carId: car().carId };
    await answer(
      garage.DELETE('/garage/v1/cars/{carId}/fills/{fillId}', { params: { path: { ...path, fillId: 'made-up' } } }),
    );
    await drawn();
    expect(times(LIST)).toBe(1);
    await answer(
      garage.DELETE('/garage/v1/cars/{carId}/papers/{paperId}', { params: { path: { ...path, paperId: 'made-up' } } }),
    );
    await drawn();
    expect(times(LIST)).toBe(2);
    expect(items()).toEqual([]);
  });

  it('nothing of it stays when the sign-in has ended', async () => {
    const { count, times } = await show({ [LIST]: [list(...TWO)] });
    state.set('expired');
    await drawn();
    expect(count()).toBe(0);
    expect(times(LIST)).toBe(1);
  });
});
