import { garage, saidOf } from '../../../testing/paper-pages';
import { json, paper } from '../../../testing/server';

const AT = '2027-03-10';
const NEW = { kind: 'INSURANCE' };
const APRIL = { ...NEW, from: '2027-04-01' };
const failed = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
const part = (dueOn: string, paid = false) => ({ dueOn, paid });
const FOUR = ['2027-04-01', '2027-07-01', '2027-10-01', '2028-01-01'];
const PARTS = ['part1', 'part2', 'part3', 'part4'];
const offers = () => [...document.querySelectorAll('mat-option')].map((one) => one.textContent.trim());
const checked = (page: HTMLElement) =>
  [...page.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].map((box) => box.checked);

describe('the form of an insurance', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ now: new Date(`${AT}T12:00:00`), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('names its kind in the title and asks for five things', async () => {
    const { page, labels, chosen } = await garage().show(NEW);
    expect(page.querySelector('h1')?.textContent).toBe('Add an insurance');
    expect(labels()).toEqual([
      'Insurer (optional)',
      'Number of the policy (optional)',
      'First day',
      'Price in euro (optional)',
      'Paid in',
    ]);
    expect(chosen()).toBe('1');
    expect(page.querySelector('details')?.open).toBe(false);
  });

  it('in four parts shows its end and the days, also while "More" is closed, and sends them', async () => {
    const { body, questions, show } = garage();
    const { page, choose, more, send, type, value } = await show(APRIL);
    await choose('4');
    expect(page.textContent).toContain('It ends on 31 March 2028.');
    expect(page.textContent).toContain('To pay until 1 April 2027, 1 July 2027, 1 October 2027 and 1 January 2028.');
    expect(questions.at(-1)).toEqual({ kind: 'INSURANCE', from: '2027-04-01', parts: '4' });
    await more();
    expect([value('validUntil'), ...PARTS.map(value)]).toEqual(['2028-03-31', ...FOUR]);
    await type('insurer', ' Example Insurance ');
    await type('policyNumber', 'EXAMPLE-0001');
    await type('price', '250');
    await send();
    expect(await body()).toEqual({
      kind: 'INSURANCE',
      validFrom: '2027-04-01',
      validUntil: '2028-03-31',
      priceCents: 25000,
      insurance: {
        insurer: 'Example Insurance',
        policyNumber: 'EXAMPLE-0001',
        payments: FOUR.map((day) => part(day)),
      },
    });
  });

  it('says the days in Bulgarian, with one full stop after the year', async () => {
    const { page, choose } = await garage().show(APRIL, 'bg');
    await choose('2');
    expect(page.textContent).toContain('За плащане до 1 април 2027 г. и 1 октомври 2027 г.');
    expect(page.textContent).not.toContain('г..');
  });

  it('offers the insurers with the typed letters, and takes any other name', async () => {
    const { body, show } = garage();
    const { field, send, settled, type } = await show(NEW);
    field('insurer').focus();
    await type('insurer', 'бул');
    await settled();
    expect(offers()).toEqual(['Бул Инс', 'Булстрад']);
    await type('insurer', 'Another one');
    expect(offers()).toEqual([]);
    await send();
    expect((await body())['insurance']).toMatchObject({ insurer: 'Another one' });
  });

  it('a chosen name stands in the field and is not offered again', async () => {
    const { field, settled, type, value } = await garage().show(NEW);
    field('insurer').focus();
    await type('insurer', 'стр');
    document.querySelector<HTMLElement>('mat-option')?.click();
    await settled();
    expect(value('insurer')).toBe('Булстрад');
    await type('insurer', 'булстрад');
    expect(offers()).toEqual([]);
  });

  it('without the list the insurer is a plain text field', async () => {
    const { body, show } = garage({ insurers: failed });
    const { field, page, send, type } = await show(NEW);
    await type('insurer', 'бул');
    expect(field('insurer').getAttribute('role')).toBeNull();
    expect(offers()).toEqual([]);
    expect(page.querySelector('[role=alert]')).toBeNull();
    await send();
    expect((await body())['insurance']).toMatchObject({ insurer: 'бул' });
  });

  it('a day typed by hand stays when the price, the number or the first day changes; the others follow', async () => {
    const { choose, more, type, value } = await garage().show(APRIL);
    await choose('4');
    await more();
    await type('part2', '2027-07-15');
    await type('price', '300');
    expect(PARTS.map(value)).toEqual(['2027-04-01', '2027-07-15', '2027-10-01', '2028-01-01']);
    await type('validFrom', '2027-04-10');
    expect(PARTS.map(value)).toEqual(['2027-04-10', '2027-07-15', '2027-10-10', '2028-01-10']);
    await choose('2');
    expect(['part1', 'part2'].map(value)).toEqual(['2027-04-10', '2027-07-15']);
  });

  it.each([
    [NEW, [true, false]],
    [APRIL, [false, false]],
  ])('the first part is ticked as paid only when it has begun: %j', async (address, ticks) => {
    const { body, show } = garage();
    const { page, choose, more, send } = await show(address);
    await choose('2');
    await more();
    expect(checked(page)).toEqual(ticks);
    await send();
    const { payments } = (await body())['insurance'] as { payments: { paid: boolean }[] };
    expect(payments.map(({ paid }) => paid)).toEqual(ticks);
  });

  it('a tick follows the first day until the person says something else', async () => {
    const { page, more, settled, type } = await garage().show(NEW);
    await more();
    await type('validFrom', '2027-04-01');
    expect(checked(page)).toEqual([false]);
    await type('validFrom', AT);
    expect(checked(page)).toEqual([true]);
    page.querySelector<HTMLInputElement>('input[type=checkbox]')?.click();
    await settled();
    await type('validFrom', '2027-03-09');
    expect(checked(page)).toEqual([false]);
  });

  it.each([
    ['part1', '2027-03-31', 'Choose 1 April 2027 or a later day.'],
    ['part2', '2027-04-01', 'Choose 2 April 2027 or a later day.'],
    ['part2', '2028-04-01', 'Choose 31 March 2028 or an earlier day.'],
    ['part2', '', 'Choose the day.'],
  ])('%s on "%s" is explained at the field, and nothing is sent', async (name, day, text) => {
    const { sent, show } = garage();
    const { page, choose, field, more, send, type } = await show(APRIL);
    await choose('2');
    await more();
    await type(name, day);
    await send();
    expect(sent).toHaveLength(0);
    expect(page.textContent).toContain(text);
    expect(document.activeElement).toBe(field(name));
  });

  it('without a proposal "More" opens at the days, which are typed by hand', async () => {
    const { body, sent, show } = garage({ propose: failed });
    const { page, field, send, type } = await show(APRIL);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('The days could not be worked out.');
    await send();
    expect(sent).toHaveLength(0);
    expect(document.activeElement).toBe(field('validUntil'));
    await type('validUntil', '2028-03-31');
    await type('part1', '2027-04-05');
    await send();
    expect(await body()).toMatchObject({
      validUntil: '2028-03-31',
      insurance: { payments: [part('2027-04-05')] },
    });
  });

  it('one from before there were details is changed and saved without parts, until a number is chosen', async () => {
    const known = paper({ validFrom: '2026-04-01', validUntil: '2027-03-31', note: 'Old' });
    const { body, questions, show } = garage({ known });
    const { chosen, choose, labels, page, send, type } = await show();
    expect(chosen()).toBeUndefined();
    expect(labels()).toContain('Paid in (optional)');
    expect(page.textContent).not.toContain('To pay until');
    await type('price', '240');
    await send();
    expect(await body()).toEqual({ ...saidOf(known), priceCents: 24000 });
    expect(questions).toEqual([{ kind: 'INSURANCE', from: '2026-04-01' }]);
    await choose('2');
    await send();
    expect((await body())['insurance']).toEqual({ payments: [part('2026-04-01'), part('2026-10-01')] });
  });

  it('a known one keeps its typed days and what is paid; of another number only the first is', async () => {
    const payments = [part('2026-04-01', true), part('2026-07-09', true), part('2026-10-01'), part('2027-01-01')];
    const known = paper({ insurance: { insurer: 'Example Insurance', payments } });
    const { body, show } = garage({ known });
    const { choose, send } = await show();
    await send();
    expect(await body()).toEqual(saidOf(known));
    await choose('1');
    await send();
    expect((await body())['insurance']).toMatchObject({ payments: [part('2026-04-01', true)] });
    await choose('4');
    await send();
    expect((await body())['insurance']).toMatchObject({ payments });
  });

  it('a number of parts that the form does not offer stays as it is', async () => {
    const payments = [part('2026-04-01', true), part('2026-08-01'), part('2026-12-01')];
    const known = paper({ insurance: { payments } });
    const { body, show } = garage({ known });
    const { send } = await show();
    await send();
    expect(await body()).toEqual(saidOf(known));
  });

  it('a draft brings back the number, the typed day and the tick', async () => {
    const { body, show } = garage();
    const before = await show(APRIL);
    await before.choose('2');
    await before.more();
    await before.type('part2', '2027-09-15');
    before.page.querySelector<HTMLInputElement>('input[type=checkbox]')?.click();
    await before.settled();
    const { page, chosen, send, value } = await show(APRIL);
    expect(page.textContent).toContain('We kept what you typed.');
    expect(page.querySelector('details')?.open).toBe(true);
    expect([chosen(), value('part1'), value('part2')]).toEqual(['2', '2027-04-01', '2027-09-15']);
    await send();
    expect((await body())['insurance']).toEqual({ payments: [part('2027-04-01', true), part('2027-09-15')] });
  });

  it.each([
    ['insurer', 81, 'Write at most 80 characters.'],
    ['policyNumber', 41, 'Write at most 40 characters.'],
  ])('%s with %d characters is refused at the field', async (name, length, text) => {
    const { sent, show } = garage();
    const { page, field, send, type } = await show(NEW);
    await type(name, 'x'.repeat(length));
    await send();
    expect(sent).toHaveLength(0);
    expect(page.textContent).toContain(text);
    expect(document.activeElement).toBe(field(name));
  });
});
