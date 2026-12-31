import { TestBed } from '@angular/core/testing';
import { MatSelect } from '@angular/material/select';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { car, expense, json, server, settled, surroundings } from '../../../testing/server';
import type { ExpenseKind } from '../../core/api/api';
import { SignIn } from '../../core/sign-in/sign-in';
import { Language } from '../../core/texts/language';
import NewExpensePage from './new-expense-page';

const NOTED = () => json(expense(), 201);
const NAMES = ['title', 'workshop', 'kilometres', 'price', 'day', 'note'] as const;
type Name = (typeof NAMES)[number];

describe('NewExpensePage', () => {
  /** The page asks for the car; the other answers are for what is sent. */
  const show = async (answers: Parameters<typeof server> = [], { choice = '', language = 'en' } = {}) => {
    TestBed.resetTestingModule();
    const asked = server(json(car()), ...answers);
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    vi.spyOn(TestBed.inject(SignIn), 'drafts').mockReturnValue('draft:ben:');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const fixture = TestBed.createComponent(NewExpensePage);
    fixture.componentRef.setInput('carId', car().carId);
    fixture.componentRef.setInput('show', choice);
    fixture.autoDetectChanges();
    await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    document.body.append(page); // only what is in the page can have the focus
    const field = (name: string) => page.querySelector<HTMLInputElement>(`[formControlName=${name}]`)!;
    const type = (typed: Partial<Record<Name, string>>) => {
      for (const [name, text] of Object.entries(typed)) {
        field(name).value = text;
        field(name).dispatchEvent(new Event('input'));
      }
    };
    const choose = async (kind: ExpenseKind) => {
      const select = fixture.debugElement.query(By.directive(MatSelect)).componentInstance as MatSelect;
      select.options.find((option) => option.value === kind)?._selectViaInteraction();
      await settled(fixture);
    };
    const send = async () => {
      page.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settled(fixture);
    };
    const kind = () => field('kind').textContent.trim();
    const values = () => NAMES.map((name) => field(name).value);
    const wrong = () => [...page.querySelectorAll('mat-error')].map((e) => e.textContent.trim());
    const labels = () => [...page.querySelectorAll('mat-label')].map((e) => e.textContent.trim());
    /** Without the question of the page itself. */
    const sent = () => asked.slice(1);
    return { fixture, page, navigate, field, type, choose, send, kind, values, wrong, labels, sent };
  };
  const RIGHT = { title: 'New brakes', price: '180,50' };
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ now: new Date('2026-12-31T12:00:00+02:00'), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('begins with no kind and the day it is in Bulgaria', async () => {
    vi.setSystemTime(new Date('2026-12-30T22:30:00Z'));
    const { page, field, kind, values } = await show();
    expect(kind()).toBe('');
    expect(values()).toEqual(['', '', '', '', '2026-12-31', '']);
    expect(field('day').max).toBe('2026-12-31');
    expect(page.textContent).toContain('Family car');
  });

  it('asks for workshop and kilometres first when it was service, and keeps what was typed', async () => {
    const { type, choose, values, labels } = await show();
    const [START, SERVICE, REST] = [
      ['Kind', 'What it was for'],
      ['Workshop (optional)', 'Kilometres (optional)'],
      ['Price in euro', 'Day', 'Note (optional)'],
    ];
    const [first, last] = [
      [...START, ...SERVICE, ...REST],
      [...START, ...REST, ...SERVICE],
    ];
    expect(labels()).toEqual(last);
    type({ workshop: 'Example Garage', kilometres: '84650', note: 'Look again' });
    for (const kind of ['MAINTENANCE', 'REPAIR', 'TYRES'] as const) {
      await choose(kind);
      expect(labels(), kind).toEqual(first);
    }
    for (const kind of ['PARKING', 'TOLL', 'WASH', 'FINE', 'OTHER'] as const) {
      await choose(kind);
      expect(labels(), kind).toEqual(last);
    }
    expect(values()).toEqual(['', 'Example Garage', '84650', '', '2026-12-31', 'Look again']);
  });

  it('opens the number keyboard, for the price with a comma', async () => {
    const { field } = await show();
    expect(['kilometres', 'price'].map((name) => field(name).getAttribute('inputmode'))).toEqual([
      'numeric',
      'decimal',
    ]);
  });

  it('sends everything that was said', async () => {
    const { navigate, type, choose, send, sent } = await show([NOTED()]);
    await choose('REPAIR');
    type({ ...RIGHT, title: ' New "front"\t<b>brakes</b> ', workshop: ' Example Garage ', kilometres: '84 650' });
    type({ day: '2026-12-30', note: 'One\nTwo ' });
    await send();
    expect(sent()[0]?.method).toBe('POST');
    expect(new URL(sent()[0]?.url ?? '').pathname).toBe(`/garage/v1/cars/${car().carId}/expenses`);
    expect(await sent()[0]?.json()).toEqual({
      kind: 'REPAIR',
      spentOn: '2026-12-30',
      totalCents: 18050,
      title: 'New "front" <b>brakes</b>',
      workshop: 'Example Garage',
      odometerKm: 84650,
      note: 'One\nTwo',
    });
    expect(navigate).toHaveBeenCalledWith(['/cars', car().carId, 'expenses'], {
      queryParams: {},
      replaceUrl: true,
      info: { expense: 'added' },
    });
  });

  it('leaves out what was not said', async () => {
    const { type, choose, send, sent } = await show([NOTED()]);
    await choose('PARKING');
    type({ title: 'Centre', price: '0', workshop: ' ', kilometres: ' ', note: '\n' });
    await send();
    expect(await sent()[0]?.json()).toEqual({
      kind: 'PARKING',
      spentOn: '2026-12-31',
      totalCents: 0,
      title: 'Centre',
    });
  });

  it.each([
    ['TYRES', { show: 'history' }],
    ['WASH', {}],
  ] as const)('from the service history back to a list where it is seen: %s', async (kind, queryParams) => {
    const { page, navigate, type, choose, send } = await show([NOTED()], { choice: 'history' });
    expect(page.querySelector('a')?.getAttribute('href')).toBe(`/cars/${car().carId}/expenses?show=history`);
    await choose(kind);
    type(RIGHT);
    await send();
    expect(navigate.mock.calls[0]?.[1]?.queryParams).toEqual(queryParams);
  });

  const KILOMETRES = 'Write whole kilometres from 0 to 2,000,000, such as 84650.';
  const PRICE = 'Write what you paid, from 0 to 1,000,000, such as 180.00.';
  it.each([
    ['title', ' ', 'Write what it was for.'],
    ['title', 'a'.repeat(101), 'Write at most 100 characters.'],
    ['workshop', 'a'.repeat(81), 'Write at most 80 characters.'],
    ['kilometres', '84650.5', KILOMETRES],
    ['kilometres', '2000001', KILOMETRES],
    ['price', '', PRICE],
    ['price', '18.005', PRICE],
    ['price', '1000000.01', PRICE],
    ['day', '', 'Choose the day.'],
    ['day', '2027-01-01', 'Choose today or an earlier day.'],
    ['day', '1899-12-31', 'Write a year from 1900 to 9999.'],
    ['note', 'a'.repeat(1001), 'Write at most 1,000 characters.'],
  ] as const)(
    '%s "%.12s" is explained at the field, which gets the focus, and nothing is sent',
    async (name, text, says) => {
      const { field, type, choose, send, wrong, sent } = await show();
      await choose('REPAIR');
      type({ ...RIGHT, [name]: text });
      await send();
      expect(sent()).toHaveLength(0);
      expect(wrong()).toEqual([says]);
      expect(document.activeElement).toBe(field(name));
      expect(field(name).value).toBe(text);
    },
  );

  it('an empty form asks for the kind first', async () => {
    const { field, send, wrong } = await show();
    await send();
    expect(wrong()).toEqual(['Choose what kind of expense it is.', 'Write what it was for.', PRICE]);
    expect(document.activeElement).toBe(field('kind'));
  });

  it.each([
    ['REPAIR', 'kilometres'],
    ['PARKING', 'price'],
  ] as const)('the first wrong field is the first one that is seen: %s', async (kind, first) => {
    const { field, type, choose, send } = await show();
    await choose(kind);
    type({ title: 'Something', price: '?', kilometres: '?' });
    await send();
    expect(document.activeElement).toBe(field(first));
  });

  it('sends what is just possible', async () => {
    const { type, choose, send, sent } = await show([NOTED()]);
    await choose('OTHER');
    const [title, workshop, note] = ['a'.repeat(100), 'b'.repeat(80), 'c'.repeat(1000)];
    type({ title, workshop, note, kilometres: '2 000 000', price: '1000000' });
    await send();
    expect(await sent()[0]?.json()).toMatchObject({
      ...{ title, workshop, note },
      ...{ odometerKm: 2_000_000, totalCents: 100_000_000 },
    });
  });

  it('a refusal stands above the button, and everything typed stays', async () => {
    const { page, type, choose, send, kind, values } = await show([json({ code: 'CAR_ARCHIVED' }, 409)]);
    await choose('REPAIR');
    type(RIGHT);
    await send();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('This car is archived.');
    expect([kind(), ...values()]).toEqual(['Repair', 'New brakes', '', '', '180,50', '2026-12-31', '']);
  });

  it('works once at a time, and a second try after a lost answer sends the same key', async () => {
    let fail = (_reason: Error): void => undefined;
    const lost = new Promise<Response>((_, reject) => (fail = reject));
    const { fixture, page, type, choose, send, sent } = await show([lost, NOTED()]);
    await choose('FINE');
    type(RIGHT);
    await send();
    await send();
    const button = page.querySelector('button[type=submit]');
    expect(button?.textContent.trim()).toBe('Noting the expense');
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(sent()).toHaveLength(1);
    fail(new Error('lost'));
    await settled(fixture);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('The server does not answer.');
    await send();
    const keys = sent().map((r) => r.headers.get('Idempotency-Key'));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  it('an expense typed before the sign-in ran out is there again with every field and its key', async () => {
    const before = await show([json({ code: 'NOT_SIGNED_IN' }, 401)]);
    await before.choose('TYRES');
    const TYPED = ['Winter', 'Example Tyres', '82900', '48', '2026-12-03', 'Rotate\nlater'];
    before.type(Object.fromEntries(NAMES.map((name, at) => [name, TYPED[at]])));
    await before.send();
    const key = before.sent()[0]?.headers.get('Idempotency-Key');
    expect(Object.keys(sessionStorage)).toEqual([`draft:ben:expense ${car().carId}`]);

    const { page, send, kind, values, labels, sent } = await show([NOTED()]);
    expect(page.textContent).toContain('We kept what you typed. Check it and save.');
    expect(kind()).toBe('Tyres');
    expect(values()).toEqual(TYPED);
    expect(labels()[2]).toBe('Workshop (optional)');
    await send();
    expect(key).toBeTruthy();
    expect(sent()[0]?.headers.get('Idempotency-Key')).toBe(key);
    expect(sessionStorage).toHaveLength(0);
  });

  it('a car that cannot be read says so', async () => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    server(json({ code: 'CAR_NOT_FOUND' }, 404));
    const fixture = TestBed.createComponent(NewExpensePage);
    fixture.componentRef.setInput('carId', car().carId);
    fixture.autoDetectChanges();
    await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('[role=alert]')).not.toBeNull();
    expect(page.querySelector('button, form')).toBeNull();
  });
});
