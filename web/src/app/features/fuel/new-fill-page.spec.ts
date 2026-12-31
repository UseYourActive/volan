import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { car, fill, json, server, settled, surroundings } from '../../../testing/server';
import type { Car, Fill } from '../../core/api/api';
import { SignIn } from '../../core/sign-in/sign-in';
import { Language } from '../../core/texts/language';
import NewFillPage from './new-fill-page';

type Answers = Parameters<typeof server>;
const NOTED = () => json(fill(), 201);

describe('NewFillPage', () => {
  /** The page asks for the car and for its last fill; the other answers are for what is sent. */
  const show = async (
    answers: Answers = [],
    {
      of = car({ fuel: 'DIESEL' }),
      last = fill(),
      language = 'en',
    }: { of?: Car; last?: Fill | null; language?: string } = {},
  ) => {
    TestBed.resetTestingModule();
    const asked = server(json(of), json({ fills: last ? [last] : [] }), ...answers);
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    vi.spyOn(TestBed.inject(SignIn), 'drafts').mockReturnValue('draft:ben:');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const fixture = TestBed.createComponent(NewFillPage);
    fixture.componentRef.setInput('carId', car().carId);
    fixture.autoDetectChanges();
    await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    document.body.append(page); // only what is in the page can have the focus
    const fuel = page.querySelector<HTMLElement>('mat-select')!;
    const [odometer, amount, price, day, full, missed] = page.querySelectorAll('input');
    if (!odometer || !amount || !price || !day || !full || !missed) throw new Error('a field is missing');
    const fields = { odometer, amount, price, day };
    const type = (typed: Partial<Record<keyof typeof fields, string>>) => {
      for (const [name, text] of Object.entries(typed)) {
        fields[name as 'day'].value = text;
        fields[name as 'day'].dispatchEvent(new Event('input'));
      }
    };
    const send = async () => {
      page.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settled(fixture);
    };
    const values = () => [
      ...[odometer.value, fuel.textContent.trim(), amount.value, price.value, day.value],
      ...[full.checked, missed.checked],
    ];
    const wrong = () => [...page.querySelectorAll('mat-error')].map((e) => e.textContent.trim());
    const labels = () => [...page.querySelectorAll('mat-label')].map((e) => e.textContent.trim());
    const check = () => page.querySelector('#unit-price')?.textContent.replace(/\s/g, ' ');
    /** Without the two questions of the page itself. */
    const sent = () => asked.slice(2);
    return { fixture, page, navigate, fields, fuel, full, missed, type, send, values, wrong, labels, check, sent };
  };
  const RIGHT = { odometer: '85000', amount: '45,5', price: '62,40' };
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ now: new Date('2026-12-31T12:00:00'), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('today, the fuel of the last fill and "full" are filled in, and the last kilometres are named', async () => {
    const { page, values } = await show([], { last: fill({ fuel: 'LPG' }) });
    expect(values()).toEqual(['', 'LPG', '', '', '2026-12-31', true, false]);
    expect(page.textContent).toContain('Last noted: 84,650 km');
    expect(page.textContent).toContain('Family car');
  });

  it.each([
    [car({ fuel: 'DIESEL' }), 'Diesel'],
    [car(), ''],
  ])('without a fill the fuel is the one of the car: %#', async (of, fuel) => {
    const { page, values } = await show([], { of, last: null });
    expect(values()[1]).toBe(fuel);
    expect(page.textContent).toContain('As on the dashboard, such as 84650');
  });

  it('opens the number keyboard, for amounts with a comma', async () => {
    const { fields } = await show();
    expect(
      [fields.odometer, fields.amount, fields.price].map((field) => field.inputMode || field.getAttribute('inputmode')),
    ).toEqual(['numeric', 'decimal', 'decimal']);
  });

  it.each(['45,5', '45.5'])('%s is sent as 45500 thousandths', async (amount) => {
    const { navigate, missed, type, send, sent } = await show([NOTED()]);
    type({ ...RIGHT, amount });
    missed.click();
    await send();
    expect(sent()[0]?.method).toBe('POST');
    expect(new URL(sent()[0]?.url ?? '').pathname).toBe(`/garage/v1/cars/${car().carId}/fills`);
    expect(await sent()[0]?.json()).toEqual({
      filledOn: '2026-12-31',
      odometerKm: 85000,
      fuel: 'PETROL',
      amountMilli: 45500,
      totalCents: 6240,
      full: true,
      missedBefore: true,
    });
    expect(navigate).toHaveBeenCalledWith(['/cars', car().carId, 'fuel'], {
      replaceUrl: true,
      info: { fill: 'added' },
    });
  });

  const AMOUNT = 'Write an amount from 0.001 to 1,000, with at most three decimals, such as 45.5.';
  const KILOMETRES = 'Write whole kilometres from 0 to 2,000,000, such as 84650.';
  const PRICE = 'Write what you paid, from 0 to 100,000, such as 62.40.';
  it.each([
    ['amount', '4.5.5', AMOUNT],
    ['amount', 'abc', AMOUNT],
    ['amount', '', AMOUNT],
    ['amount', '0', AMOUNT],
    ['amount', '1000.001', AMOUNT],
    ['odometer', '', KILOMETRES],
    ['odometer', '84650.5', KILOMETRES],
    ['odometer', '2000001', KILOMETRES],
    ['price', '', PRICE],
    ['price', '62.405', PRICE],
    ['price', '100000.01', PRICE],
    ['day', '', 'Choose the day.'],
    ['day', '2027-01-01', 'Choose today or an earlier day.'],
    ['day', '1899-12-31', 'Write a year from 1900 to 9999.'],
  ] as const)(
    '%s "%s" is explained at the field, which gets the focus, and nothing is sent',
    async (name, text, says) => {
      const { fields, type, send, wrong, sent } = await show();
      type({ ...RIGHT, [name]: text });
      await send();
      expect(sent()).toHaveLength(0);
      expect(wrong()).toEqual([says]);
      expect(document.activeElement).toBe(fields[name]);
      expect(fields[name].value).toBe(text);
    },
  );

  it('asks for the fuel when neither a fill nor the car says one', async () => {
    const { fuel, type, send, wrong, labels, check, sent } = await show([], { of: car(), last: null });
    expect(labels()).toContain('Amount');
    type(RIGHT);
    await send();
    expect(sent()).toHaveLength(0);
    expect(wrong()).toEqual(['Choose the fuel.']);
    expect(document.activeElement).toBe(fuel);
    expect(check()).toBe('');
  });

  it.each([
    [{ odometer: '0', amount: '0,001', price: '0' }, [0, 1, 0]],
    [{ odometer: '2 000 000', amount: '1000', price: '100000' }, [2_000_000, 1_000_000, 10_000_000]],
  ])('sends what is just possible: %#', async (typed, numbers) => {
    const { type, send, sent } = await show([NOTED()]);
    type(typed);
    await send();
    const said = (await sent()[0]?.json()) as Fill;
    expect([said.odometerKm, said.amountMilli, said.totalCents]).toEqual(numbers);
  });

  it.each([
    ['PETROL', 'en', 'Litres', 'Check: €1.371 per litre'],
    ['CNG', 'en', 'Kilograms', 'Check: €1.371 per kilogram'],
    ['ELECTRIC', 'en', 'kWh', 'Check: €1.371 per kWh'],
    ['PETROL', 'bg', 'Литри', 'Проверка: 1,371 € за литър'],
    ['CNG', 'bg', 'Килограми', 'Проверка: 1,371 € за килограм'],
  ] as const)('shows the price of a unit while typing: %s %s', async (fuel, language, label, text) => {
    const { fixture, fields, labels, type, check } = await show([], { last: fill({ fuel }), language });
    expect(labels()).toContain(label);
    expect(check()).toBe('');
    type({ amount: '45.5' });
    await settled(fixture);
    expect(check()).toBe('');
    type({ price: '62,40' });
    await settled(fixture);
    expect(check()).toBe(text);
    expect(fields.price.getAttribute('aria-describedby')?.split(' ')).toContain('unit-price');
    type({ amount: '4.5.5' });
    await settled(fixture);
    expect(check()).toBe('');
  });

  it.each([
    ['en', 'This does not fit your other fills: a later day cannot have fewer kilometres.'],
    ['bg', 'Това не съвпада с другите зареждания: по-късен ден не може да има по-малко километри.'],
  ])(
    'kilometres that do not fit are explained at their field, and everything typed stays: %s',
    async (language, text) => {
      const refused = json({ code: 'ODOMETER_DOES_NOT_FIT' }, 422);
      const { page, fields, type, send, values, wrong } = await show([refused], { language });
      type({ ...RIGHT, odometer: '8465', day: '2026-12-30' });
      const before = values();
      await send();
      expect(wrong()).toHaveLength(1);
      expect(wrong()[0]).toContain(text);
      expect(fields.odometer.closest('mat-form-field')?.textContent).toContain(text);
      expect(document.activeElement).toBe(fields.odometer);
      expect(page.querySelector('[role=alert]')).toBeNull();
      expect(values()).toEqual(before);
    },
  );

  it.each([{ odometer: '85001' }, { day: '2026-12-29' }])('that refusal goes away with %o', async (changed) => {
    const { fixture, type, send, wrong } = await show([json({ code: 'ODOMETER_DOES_NOT_FIT' }, 422)]);
    type(RIGHT);
    await send();
    expect(wrong()).toHaveLength(1);
    type(changed);
    await settled(fixture);
    expect(wrong()).toEqual([]);
  });

  it('what was refused can be sent again as it is, because another fill can have been corrected', async () => {
    const { type, send, sent } = await show([json({ code: 'ODOMETER_DOES_NOT_FIT' }, 422), NOTED()]);
    type(RIGHT);
    await send();
    await send();
    expect(sent()).toHaveLength(2);
  });

  it('a fuel that the service misses is explained at its field', async () => {
    const { fuel, type, send, wrong } = await show([json({ code: 'FUEL_MISSING' }, 422)]);
    type(RIGHT);
    await send();
    expect(wrong()).toEqual(['Choose the fuel.']);
    expect(document.activeElement).toBe(fuel);
  });

  it('every other refusal stands above the button, and everything typed stays', async () => {
    const { page, type, send, values } = await show([json({ code: 'CAR_ARCHIVED' }, 409)]);
    type(RIGHT);
    await send();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('This car is archived.');
    expect(values()).toEqual(['85000', 'Petrol', '45,5', '62,40', '2026-12-31', true, false]);
  });

  it('a lost answer and a second click send the same key', async () => {
    const { page, type, send, sent } = await show([new Error('lost'), NOTED()]);
    type(RIGHT);
    await send();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('The server does not answer.');
    await send();
    const keys = sent().map((r) => r.headers.get('Idempotency-Key'));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  it('works once at a time', async () => {
    let reply = (_answer: Response): void => undefined;
    const { fixture, page, type, send, sent } = await show([new Promise<Response>((done) => (reply = done))]);
    type(RIGHT);
    await send();
    await send();
    const button = page.querySelector('button[type=submit]');
    expect(button?.textContent.trim()).toBe('Noting the fill');
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(sent()).toHaveLength(1);
    reply(NOTED());
    await settled(fixture);
  });

  it('a fill typed before the sign-in ran out is there again with every field and its key', async () => {
    const before = await show([json({ code: 'NOT_SIGNED_IN' }, 401)], { last: fill({ fuel: 'LPG' }) });
    before.type({ ...RIGHT, day: '2026-12-30' });
    before.full.click();
    before.missed.click();
    await before.send();
    const key = before.sent()[0]?.headers.get('Idempotency-Key');
    expect(Object.keys(sessionStorage)).toEqual([`draft:ben:fuel ${car().carId}`]);

    const { page, send, values, check, sent } = await show([NOTED()]);
    expect(page.textContent).toContain('We kept what you typed. Check it and save.');
    expect(values()).toEqual(['85000', 'LPG', '45,5', '62,40', '2026-12-30', false, true]);
    expect(check()).toBe('Check: €1.371 per litre');
    await send();
    expect(key).toBeTruthy();
    expect(sent()[0]?.headers.get('Idempotency-Key')).toBe(key);
    expect(sessionStorage).toHaveLength(0);
  });
});
