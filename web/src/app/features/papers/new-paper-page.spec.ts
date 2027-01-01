import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { besides, garage } from '../../../testing/paper-pages';
import { car, json, paper, server as answers, settled, surroundings } from '../../../testing/server';
import { SignIn } from '../../core/sign-in/sign-in';
import { Language } from '../../core/texts/language';
import NewPaperPage from './new-paper-page';

/** These answer what is saved, and not what the form asks by itself. */
const server = (...all: Parameters<typeof answers>) => besides(answers(...all));

describe('NewPaperPage', () => {
  const show = async (address: { kind?: string; from?: string } = { kind: 'INSURANCE' }, language = 'en') => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    vi.spyOn(TestBed.inject(SignIn), 'drafts').mockReturnValue('draft:ben:');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const fixture = TestBed.createComponent(NewPaperPage);
    fixture.componentRef.setInput('carId', car().carId);
    for (const [name, value] of Object.entries(address)) fixture.componentRef.setInput(name, value);
    fixture.autoDetectChanges();
    await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    document.body.append(page); // only what is in the page can have the focus
    page.querySelector<HTMLElement>('details:not([open]) summary')?.click(); // jsdom opens it as a browser does
    await settled(fixture);
    const field = (name: string) => page.querySelector<HTMLInputElement>(`[name=${name}]`)!;
    const [first, last] = [field('validFrom'), field('validUntil')];
    const [price, note] = [field('price'), field('note')];
    const type = (field: HTMLInputElement, text: string) => {
      field.value = text;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const send = async () => {
      page.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settled(fixture);
    };
    const values = () => [first.value, last.value, price.value, note.value];
    return {
      fixture,
      page,
      navigate,
      fields: { first, last, price, note },
      first,
      last,
      price,
      note,
      type,
      send,
      values,
    };
  };
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ now: new Date('2026-12-31T12:00:00'), toFake: ['Date'] });
    server();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('renewing an insurance until 2027-03-31 proposes 2027-04-01 to 2028-03-31', async () => {
    const { page, values } = await show({ kind: 'INSURANCE', from: '2027-04-01' });
    expect(page.querySelector('h1')?.textContent).toBe('Renew the insurance');
    expect(values()).toEqual(['2027-04-01', '2028-03-31', '', '']);
  });

  it('a new one begins today and is good for a year', async () => {
    const { page, values } = await show();
    expect(page.querySelector('h1')?.textContent).toBe('Add an insurance');
    expect(values()).toEqual(['2026-12-31', '2027-12-30', '', '']);
  });

  it.each([
    [
      'en',
      ['Insurer (optional)', 'Number of the policy (optional)', 'First day', 'Price in euro (optional)'],
      ['Last day', 'To pay until', 'Note (optional)'],
    ],
    [
      'bg',
      ['Застраховател (по желание)', 'Номер на полицата (по желание)', 'Първи ден', 'Цена в евро (по желание)'],
      ['Последен ден', 'За плащане до', 'Бележка (по желание)'],
    ],
  ])('says in the name of a field that it may stay empty: %s', async (language, names, behind) => {
    const { page } = await show(undefined, language);
    expect([...page.querySelectorAll('mat-label')].map((label) => label.textContent.trim())).toEqual([
      ...names,
      ...behind,
    ]);
  });

  it('ignores a day in the address that does not exist', async () => {
    const { page, values } = await show({ kind: 'INSURANCE', from: '2027-02-30' });
    expect(page.querySelector('h1')?.textContent).toBe('Add an insurance');
    expect(values()).toEqual(['2026-12-31', '2027-12-30', '', '']);
  });

  it('renewing one that ended long ago begins today', async () => {
    const { values } = await show({ kind: 'INSURANCE', from: '2026-04-01' });
    expect(values()).toEqual(['2026-12-31', '2027-12-30', '', '']);
  });

  it.each([{}, { kind: 'constructor' }])('without a known kind offers the four: %j', async (address) => {
    const { page } = await garage().show(address);
    expect(page.querySelector('h1')?.textContent).toBe('Add a paper');
    expect(page.querySelector('form')).toBeNull();
    expect([...page.querySelectorAll('li a')].map((a) => [a.textContent.trim(), a.getAttribute('href')])).toEqual([
      ['Add an insurance', '/?kind=INSURANCE'],
      ['Add an inspection', '/?kind=INSPECTION'],
      ['Add a vignette', '/?kind=VIGNETTE'],
      ['Add a tax', '/?kind=TAX'],
    ]);
  });

  it('the last day follows the first one until the person changes it', async () => {
    const { fixture, first, last, type } = await show();
    type(first, '2027-02-01');
    await settled(fixture);
    expect(last.value).toBe('2028-01-31');
    type(first, '0002-02-01'); // in the middle of typing the year
    expect(last.value).toBe('2028-01-31');
    type(last, '2027-02-07');
    type(first, '2027-02-03');
    await settled(fixture);
    expect(last.value).toBe('2027-02-07');
  });

  it.each([
    [{}, { first: '' }, 'Choose the first day.', 'first'],
    [{}, { first: '1899-12-31' }, 'Write a year from 1900 to 9999.', 'first'],
    [{}, { last: '' }, 'Choose the last day.', 'last'],
    [{}, { last: '1027-01-01' }, 'Write a year from 1900 to 9999.', 'last'],
    [{ from: '2027-04-01' }, { last: '2027-03-31' }, 'Choose 1 April 2027 or a later day.', 'last'],
    [{}, { last: '2027-06-30', first: '2027-07-01' }, 'Choose 1 July 2027 or a later day.', 'last'],
    [{}, { price: 'cheap' }, 'Write an amount from 0 to 100,000, such as 250.00.', 'price'],
    [{}, { price: '-1' }, 'Write an amount from 0 to 100,000, such as 250.00.', 'price'],
    [{}, { price: '100000.01' }, 'Write an amount from 0 to 100,000, such as 250.00.', 'price'],
    [{}, { price: '1.500' }, 'Write an amount from 0 to 100,000, such as 250.00.', 'price'],
    [{}, { note: 'n'.repeat(201) }, 'Write at most 200 characters.', 'note'],
  ] as const)('sends nothing while a value is wrong, and goes to it: %#', async (address, typed, text, wrong) => {
    const asked = server();
    const shown = await show({ kind: 'INSURANCE', ...address });
    for (const [name, value] of Object.entries(typed)) shown.type(shown[name as 'first'], value);
    await shown.send();
    expect(asked).toHaveLength(0);
    expect(shown.page.textContent).toContain(text);
    expect(document.activeElement).toBe(shown.fields[wrong]);
  });

  it('an end that is right again after the first day changed is no longer refused', async () => {
    const asked = server(json(paper(), 201));
    const { first, last, type, send } = await show();
    type(last, '2026-12-30');
    await send();
    expect(asked).toHaveLength(0);
    type(first, '2026-12-30');
    await send();
    expect(asked).toHaveLength(1);
  });

  it('sends what was typed, the price in cents, and goes back to the car', async () => {
    const asked = server(json(paper(), 201));
    const { navigate, price, note, type, send } = await show({ kind: 'INSURANCE', from: '2027-04-01' });
    type(price, ' 250,5 ');
    type(note, '  Paid in\ntwo parts ');
    await send();
    expect(asked[0]?.method).toBe('POST');
    expect(new URL(asked[0]?.url ?? '').pathname).toBe(`/garage/v1/cars/${car().carId}/papers`);
    expect(await asked[0]?.json()).toEqual({
      kind: 'INSURANCE',
      validFrom: '2027-04-01',
      validUntil: '2028-03-31',
      priceCents: 25050,
      note: 'Paid in\ntwo parts',
      insurance: { payments: [{ dueOn: '2027-04-01', paid: false }] },
    });
    expect(navigate).toHaveBeenCalledWith(['/cars', car().carId], { replaceUrl: true, info: { paper: 'paperAdded' } });
  });

  it.each([
    ['', undefined],
    ['0', 0],
    ['100 000', 10_000_000],
    ['19.99', 1999],
  ])('the price "%s" is sent as %s', async (text, cents) => {
    const asked = server(json(paper(), 201));
    const { price, type, send } = await show();
    type(price, text);
    await send();
    expect(((await asked[0]?.json()) as { priceCents?: number }).priceCents).toBe(cents);
  });

  it.each([
    ['PAPER_ENDS_BEFORE_IT_BEGINS', 'en', 'The last day is before the first day.'],
    ['PAPER_ENDS_BEFORE_IT_BEGINS', 'bg', 'Последният ден е преди първия.'],
    ['CAR_ARCHIVED', 'en', 'This car is archived.'],
    ['IDEMPOTENCY_KEY_REUSED', 'en', 'This was already sent with other details.'],
  ])('says in words why it was refused, and keeps what was typed: %s %s', async (code, language, text) => {
    server(json({ code }, 409));
    const { page, note, type, send } = await show(undefined, language);
    type(note, 'At the post office');
    await send();
    expect(page.querySelector('[role=alert]')?.textContent).toContain(text);
    expect(note.value).toBe('At the post office');
  });

  it('works once at a time', async () => {
    let reply = (_answer: Response): void => undefined;
    const asked = server(new Promise<Response>((done) => (reply = done)));
    const { fixture, page, send } = await show();
    await send();
    await send();
    const button = page.querySelector('button[type=submit]');
    expect(button?.textContent.trim()).toBe('Adding the paper');
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(asked).toHaveLength(1);
    reply(json(paper(), 201));
    await settled(fixture);
  });

  it('a paper typed before the sign-in ran out is there again with its key, and nothing is calculated anew', async () => {
    const asked = server(json({ code: 'NOT_SIGNED_IN' }, 401), json(paper(), 201));
    const before = await show();
    before.type(before.last, '2027-01-06');
    before.type(before.price, '19.99');
    before.type(before.note, 'At the border');
    await before.send();

    const other = await show({ kind: 'TAX' });
    expect(other.page.textContent, 'a draft belongs to one kind').not.toContain('We kept what you typed');

    // Also when it is renewed now
    const { page, first, last, type, send, values } = await show({ kind: 'INSURANCE', from: '2027-04-01' });
    expect(page.textContent).toContain('We kept what you typed. Check it and save.');
    expect(values()).toEqual(['2026-12-31', '2027-01-06', '19.99', 'At the border']);
    type(first, '2027-01-01');
    expect(last.value).toBe('2027-01-06');
    type(first, '2026-12-31');
    await send();
    const keys = asked.map((r) => r.headers.get('Idempotency-Key'));
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(sessionStorage).toHaveLength(0);
  });
});
