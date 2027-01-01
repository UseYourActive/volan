import { garage, saidOf } from '../../../testing/paper-pages';
import { json, paper } from '../../../testing/server';

const AT = '2027-03-10';
const NEW = { kind: 'TAX' };
const failed = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
const part = (dueOn: string, paid = false) => ({ dueOn, paid });
/** As after 30 April: nothing is cheaper any more, and the whole year is due in June. */
const inMay = (asked: URLSearchParams) => {
  const year = asked.get('from')?.slice(0, 4);
  const payments = asked.get('parts') === '2' ? [`${year}-06-30`, `${year}-10-31`] : [`${year}-06-30`];
  return json({ validFrom: `${year}-01-01`, validUntil: `${year}-10-31`, payments });
};

describe('the form of a tax', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ now: new Date(`${AT}T12:00:00`), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('names its kind in the title and asks for three things, for this year and at once', async () => {
    const { page, chosen, labels, value } = await garage().show(NEW);
    expect(page.querySelector('h1')?.textContent).toBe('Add a tax');
    expect(labels()).toEqual(['Year', 'Amount in euro (optional)', 'Paid']);
    expect([value('year'), chosen()]).toEqual(['2027', '1']);
    expect(page.querySelector('details')?.open).toBe(false);
  });

  it('at once says until when it costs less', async () => {
    const { body, show } = garage();
    const { page, send } = await show(NEW);
    expect(page.textContent).toContain('At once it costs 5 % less until 30 April 2027.');
    await send();
    expect(await body()).toEqual({
      kind: 'TAX',
      validFrom: '2027-01-01',
      validUntil: '2027-10-31',
      tax: { year: 2027, payments: [part('2027-04-30')] },
    });
  });

  it('in two parts sends both days and says nothing about costing less', async () => {
    const { body, questions, show } = garage();
    const { page, choose, send } = await show(NEW);
    await choose('2');
    expect(questions.at(-1)).toEqual({ kind: 'TAX', from: '2027-01-01', parts: '2' });
    expect(page.textContent).toContain('To pay until 30 June 2027 and 31 October 2027.');
    expect(page.textContent).not.toContain('less');
    await send();
    expect((await body())['tax']).toEqual({ year: 2027, payments: [part('2027-06-30'), part('2027-10-31')] });
  });

  it('when the service answers no discount, nothing is said about one', async () => {
    const { page } = await garage({ propose: inMay }).show(NEW);
    expect(page.textContent).toContain('To pay until 30 June 2027.');
    expect(page.textContent).not.toContain('less');
  });

  it.each([
    ['2028-01-01', '2028'],
    ['2026-01-01', '2026'],
  ])('the next tax begins with the year of its address, also one that has passed: %s', async (from, year) => {
    const { value } = await garage().show({ ...NEW, from });
    expect(value('year')).toBe(year);
  });

  it('another year has other days, except a typed one', async () => {
    const { choose, more, type, value } = await garage().show(NEW);
    await choose('2');
    await more();
    await type('part2', '2028-11-15');
    await type('year', '2028');
    expect([value('part1'), value('part2')]).toEqual(['2028-06-30', '2028-11-15']);
    await type('price', '99');
    expect(value('part2')).toBe('2028-11-15');
  });

  it('a typed day after the one of the law is the last day, until it is corrected', async () => {
    const { body, show } = garage();
    const { more, send, type } = await show(NEW);
    await more();
    await type('part1', '2028-02-10');
    await send();
    expect((await body())['validUntil']).toBe('2028-02-10');

    const known = paper({
      kind: 'TAX',
      validFrom: '2027-01-01',
      validUntil: '2028-02-10',
      tax: { year: 2027, payments: [part('2028-02-10')] },
    });
    const stored = garage({ known });
    const shown = await stored.show();
    await shown.more();
    await shown.type('part1', '2027-02-10');
    await shown.send();
    expect(await stored.body()).toMatchObject({
      validUntil: '2027-10-31',
      tax: { payments: [part('2027-02-10')] },
    });
  });

  it.each(['', '27', '1899', '20 27'])('the year "%s" is refused at the field', async (year) => {
    const { sent, show } = garage();
    const { page, field, send, type } = await show(NEW);
    await type('year', year);
    await send();
    expect(sent).toHaveLength(0);
    expect(page.textContent).toContain('Write a year from 1900 to 9999.');
    expect(document.activeElement).toBe(field('year'));
  });

  it('a known one says until when it costs less, and is saved as it was', async () => {
    const known = paper({
      kind: 'TAX',
      validFrom: '2027-01-01',
      validUntil: '2027-10-31',
      tax: { year: 2027, payments: [part('2027-04-30', true)] },
    });
    const { body, show } = garage({ known });
    const { page, send } = await show();
    expect(page.textContent).toContain('5 % less until 30 April 2027');
    await send();
    expect(await body()).toEqual(saidOf(known));
  });

  it('when the cheaper day has passed, two parts have their own days and not that one', async () => {
    const known = paper({
      kind: 'TAX',
      validFrom: '2027-01-01',
      validUntil: '2027-10-31',
      tax: { year: 2027, payments: [part('2027-04-30')] },
    });
    const { body, show } = garage({ known, propose: inMay });
    const { choose, send } = await show();
    await choose('2');
    await send();
    expect((await body())['tax']).toEqual({ year: 2027, payments: [part('2027-06-30'), part('2027-10-31')] });
  });

  it('one from before there were years is saved as it was; with parts it needs its year', async () => {
    const known = paper({ kind: 'TAX', validFrom: '2026-12-31', validUntil: '2027-12-30' });
    const { body, sent, show } = garage({ known });
    const { page, choose, labels, send, type } = await show();
    expect(labels()).toEqual(['Year (optional)', 'Amount in euro (optional)', 'Paid (optional)']);
    await send();
    expect(await body()).toEqual(saidOf(known));
    await choose('2');
    await send();
    expect(sent).toHaveLength(1);
    expect(page.textContent).toContain('Write a year from 1900 to 9999.');
    await type('year', '2027');
    await send();
    expect(await body()).toEqual({
      kind: 'TAX',
      validFrom: '2027-01-01',
      validUntil: '2027-10-31',
      tax: { year: 2027, payments: [part('2027-06-30'), part('2027-10-31')] },
    });
  });

  it.each(['2026', '2025'])('a year that was typed (%s) and cleared again leaves no last day behind', async (year) => {
    const known = paper({ kind: 'TAX', validFrom: '2025-01-01', validUntil: '2025-12-31' });
    const { body, show } = garage({ known });
    const { send, type } = await show();
    await type('year', year);
    await type('year', year.slice(0, 3));
    await type('year', '');
    await send();
    expect(await body()).toEqual(saidOf(known));
  });

  it('a year that is cleared before the answer came leaves the stored last day', async () => {
    const known = paper({ kind: 'TAX', validFrom: '2025-01-01', validUntil: '2025-12-31' });
    const { body, show } = garage({ known, propose: () => new Promise<Response>(() => undefined) });
    const { send, type } = await show();
    await type('year', '2026');
    await type('year', '');
    await send();
    expect(await body()).toEqual(saidOf(known));
  });

  it('a year for which nothing is proposed does not take the last day of the one typed before', async () => {
    const known = paper({ kind: 'TAX', validFrom: '2025-01-01', validUntil: '2025-12-31' });
    const { sent, show } = garage({ known });
    const { page, send, type } = await show();
    await type('year', '2026');
    await type('year', '9999');
    await send();
    expect(sent).toHaveLength(0);
    expect(page.textContent).toContain('Choose how it is paid.');
  });

  it('one with a year and without parts has its stored last day again when its year comes back', async () => {
    const known = paper({ kind: 'TAX', validFrom: '2026-01-01', validUntil: '2026-12-31', tax: { year: 2026 } });
    const { body, show } = garage({ known });
    const { send, type } = await show();
    await type('year', '2027');
    await type('year', '2026');
    await send();
    expect(await body()).toEqual(saidOf(known));
  });

  it('without a proposal another year does not keep the last day of the old one', async () => {
    const known = paper({
      kind: 'TAX',
      validFrom: '2027-01-01',
      validUntil: '2027-10-31',
      tax: { year: 2027, payments: [part('2027-04-30')] },
    });
    const { body, show } = garage({ known, propose: failed });
    const { page, more, send, type } = await show();
    await type('year', '2026');
    expect(page.querySelector('[role=alert]')).not.toBeNull();
    await more();
    await type('part1', '2026-04-30');
    await send();
    expect(await body()).toMatchObject({ validFrom: '2026-01-01', validUntil: '2026-04-30' });
  });

  it.each([
    ['another year', '2027-10-31', 'year', '2026', '2026-04-30', '2026-10-31'],
    ['another number of parts', '2028-02-10', 'parts', '2', '2027-04-30', '2027-10-31'],
  ])('when the stored days cannot be compared, %s has its own last day', async (_, last, name, other, typed, end) => {
    const known = paper({
      kind: 'TAX',
      validFrom: '2027-01-01',
      validUntil: last,
      tax: { year: 2027, payments: [part(last === '2027-10-31' ? '2027-04-30' : last)] },
    });
    const stored = (asked: URLSearchParams) => asked.get('from') === '2027-01-01' && asked.get('parts') === '1';
    const { body, show } = garage({ known, propose: (asked) => (stored(asked) ? failed() : inMay(asked)) });
    const { page, choose, more, send, type } = await show();
    await (name === 'year' ? type(name, other) : choose(other));
    expect(page.querySelector('[role=alert]')).not.toBeNull();
    await more();
    await type('part1', typed);
    if (name === 'parts') await type('part2', '2027-09-30');
    await send();
    expect(await body()).toMatchObject({ validFrom: `${end.slice(0, 4)}-01-01`, validUntil: end });
  });

  it('without a proposal the days are typed by hand', async () => {
    const { body, show } = garage({ propose: failed });
    const { page, field, send, type } = await show(NEW);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Type them yourself');
    await send();
    expect(document.activeElement).toBe(field('part1'));
    await type('part1', '2027-04-30');
    await send();
    expect(await body()).toMatchObject({ validUntil: '2027-04-30', tax: { payments: [part('2027-04-30')] } });
  });

  it('a draft still says until when it costs less', async () => {
    const { questions, show } = garage();
    await (await show(NEW)).type('price', '80');
    const { page, value } = await show(NEW);
    expect(value('price')).toBe('80');
    expect(page.textContent).toContain('5 % less until 30 April 2027');
    expect(questions).toHaveLength(1);
  });
});
