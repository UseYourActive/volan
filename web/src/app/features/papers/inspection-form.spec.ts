import { garage, saidOf } from '../../../testing/paper-pages';
import { json, paper } from '../../../testing/server';

const AT = '2027-03-10';
const KILOMETRES = 'Kilometres (optional)';

describe('the form of an inspection', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ now: new Date(`${AT}T12:00:00`), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const NEW = { kind: 'INSPECTION' };

  it('names its kind in the title and asks for four things, the rest is behind "More"', async () => {
    const { page, labels, more } = await garage().show(NEW);
    expect(page.querySelector('h1')?.textContent).toBe('Add an inspection');
    const first = ['Result', 'Day of the inspection', KILOMETRES, 'Next inspection until'];
    expect(labels()).toEqual(first);
    await more();
    expect(labels()).toEqual([...first, 'Station (optional)', 'Price in euro (optional)', 'Note (optional)']);
  });

  it('sends the result, the day, the kilometres and what is behind "More"', async () => {
    const { body, show } = garage();
    const { choose, more, send, type, value } = await show(NEW);
    await choose('PASSED');
    expect(value('validUntil')).toBe('2028-03-09');
    await type('kilometres', '84 650');
    await more();
    await type('station', ' Example\tStation ');
    await type('price', '40');
    await send();
    expect(await body()).toEqual({
      kind: 'INSPECTION',
      validFrom: AT,
      validUntil: '2028-03-09',
      priceCents: 4000,
      inspection: { result: 'PASSED', odometerKm: 84650, station: 'Example Station' },
    });
  });

  it('a failed one has no last day to type, and ends on its own day', async () => {
    const { body, questions, show } = garage();
    const { choose, labels, send, type } = await show(NEW);
    await choose('FAILED');
    expect(labels()).toEqual(['Result', 'Day of the inspection', KILOMETRES]);
    await type('validFrom', '2027-03-09');
    await send();
    expect(await body()).toEqual({
      kind: 'INSPECTION',
      validFrom: '2027-03-09',
      validUntil: '2027-03-09',
      inspection: { result: 'FAILED' },
    });
    expect(questions).toHaveLength(0);
  });

  it('a new car is asked for its first registration and gets the end of the third year', async () => {
    const { questions, show } = garage();
    const { page, choose, labels, value } = await show(NEW);
    await choose('NOT_YET_INSPECTED');
    expect(labels()).toContain('First registered on');
    expect(value('validUntil')).toBe('2030-03-09');
    expect(page.textContent).toContain('three years after the first registration');
    expect(questions).toEqual([{ kind: 'INSPECTION', from: AT, result: 'NOT_YET_INSPECTED' }]);
  });

  it.each([
    [2015, false],
    [null, true],
  ])('says that the protocol counts, and with the year %s whether the year would help', async (year, helps) => {
    const { page } = await garage({ year }).show(NEW);
    expect(page.textContent).toContain('The day on the protocol of the inspection counts.');
    expect(page.textContent.includes('Add the year of the car')).toBe(helps);
  });

  it('renewing begins today, whenever the old one ends, and no result is chosen', async () => {
    const { page, chosen, value } = await garage().show({ ...NEW, from: '2027-05-01' });
    expect(page.querySelector('h1')?.textContent).toBe('Renew the inspection');
    expect(value('validFrom')).toBe(AT);
    expect(chosen()).toBeUndefined();
  });

  it('without a proposal the person reads so, types the day and saves', async () => {
    const { body, show } = garage({ propose: () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503) });
    const { page, choose, send, type } = await show(NEW);
    await choose('PASSED');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be worked out. Type it yourself.');
    await type('validUntil', '2028-03-08');
    await send();
    expect((await body())['validUntil']).toBe('2028-03-08');
  });

  it.each([
    ['kilometres', 'many', 'Write whole kilometres from 0 to 2,000,000'],
    ['station', 's'.repeat(81), 'Write at most 80 characters.'],
    ['price', 'cheap', 'Write an amount from 0 to 100,000'],
  ])('sends nothing while %s is wrong, and goes to it', async (name, text, said) => {
    const { sent, show } = garage();
    const { page, choose, field, more, send, type } = await show(NEW);
    await choose('PASSED');
    await more();
    await type(name, text);
    await send();
    expect(sent).toHaveLength(0);
    expect(page.textContent).toContain(said);
    expect(document.activeElement).toBe(field(name));
  });

  it('saving a known one without a change sends what is stored', async () => {
    const known = paper({
      kind: 'INSPECTION',
      validFrom: AT,
      validUntil: '2028-03-01',
      inspection: { result: 'PASSED', odometerKm: 0, station: 'Example Station' },
    });
    const { body, show } = garage({ known });
    const { page, labels, send, type, value } = await show();
    expect(page.querySelector('h1')?.textContent).toBe('Change the inspection');
    expect(labels()).toContain('Station (optional)');
    await send();
    expect(await body()).toEqual(saidOf(known));
    await type('validFrom', '2027-03-11');
    expect(value('validUntil'), 'the day of the protocol stays').toBe('2028-03-01');
  });

  describe('when the comparison of a known one with its proposal', () => {
    const known = paper({
      kind: 'INSPECTION',
      validFrom: AT,
      validUntil: '2028-03-09',
      inspection: { result: 'PASSED' },
    });
    const failed = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
    const ordinary = (asked: URLSearchParams) =>
      json({ validFrom: AT, validUntil: asked.get('result') === 'PASSED' ? '2028-03-09' : '2030-03-09' });

    it('fails once, a change compares again and gets the day of the new result', async () => {
      let asked = 0;
      const { body, show } = garage({ known, propose: (query) => (asked++ ? ordinary(query) : failed()) });
      const { choose, send } = await show();
      await choose('NOT_YET_INSPECTED');
      await send();
      expect(await body()).toMatchObject({ validUntil: '2030-03-09', inspection: { result: 'NOT_YET_INSPECTED' } });
    });

    it('fails again, the stored day stays and the person reads that it is to be checked', async () => {
      const { page, choose, value } = await garage({
        known,
        propose: (query) => (query.get('result') === 'PASSED' ? failed() : ordinary(query)),
      }).show();
      await choose('NOT_YET_INSPECTED');
      expect(value('validUntil')).toBe('2028-03-09');
      expect(page.querySelector('[role=alert]')?.textContent).toContain('It is as it was saved: check it.');
    });
  });

  it('a failed one that is corrected gets a proposal', async () => {
    const known = paper({ kind: 'INSPECTION', validFrom: AT, validUntil: AT, inspection: { result: 'FAILED' } });
    const { choose, value } = await garage({ known }).show();
    await choose('PASSED');
    expect(value('validUntil')).toBe('2028-03-09');
  });

  it('one without a result can be opened, changed and saved', async () => {
    const known = paper({ kind: 'INSPECTION', validFrom: '2026-03-10', validUntil: '2027-03-09', priceCents: 3500 });
    const { body, show } = garage({ known });
    const { send, type, value } = await show();
    expect([value('validFrom'), value('validUntil'), value('price')]).toEqual(['2026-03-10', '2027-03-09', '35.00']);
    await type('note', 'Changed');
    await send();
    const said = { kind: 'INSPECTION', validFrom: '2026-03-10', validUntil: '2027-03-09', priceCents: 3500 };
    expect(await body()).toEqual({ ...said, note: 'Changed' });
  });

  it('shows no day of the earlier result while the next one is on its way, and says so when it is slow', async () => {
    let reply = (_answer: Response): void => undefined;
    const { show } = garage({
      propose: (asked) =>
        asked.get('result') === 'PASSED'
          ? json({ validFrom: AT, validUntil: '2028-03-09' })
          : new Promise((done) => (reply = done)),
    });
    const { page, choose, settled, value } = await show(NEW);
    await choose('PASSED');
    await choose('NOT_YET_INSPECTED');
    expect(value('validUntil')).toBe('');
    await new Promise((done) => setTimeout(done, 350));
    await settled();
    expect(page.textContent).toContain('Working out the day of the next inspection');
    reply(json({ validFrom: AT, validUntil: '2030-03-09' }));
    await settled();
    expect(page.textContent).not.toContain('Working out');
    expect(value('validUntil')).toBe('2030-03-09');
  });

  it('does not wait for a day that was typed', async () => {
    const { body, show } = garage({ propose: () => new Promise(() => undefined) });
    const { choose, send, type } = await show(NEW);
    await choose('PASSED');
    await type('validUntil', '2028-03-08');
    await send();
    expect((await body())['validUntil']).toBe('2028-03-08');
  });

  it('asks again when the sign-in ran out at the proposal', async () => {
    let signedIn = false;
    const { show } = garage({
      propose: () =>
        signedIn ? json({ validFrom: AT, validUntil: '2028-03-09' }) : json({ code: 'NOT_SIGNED_IN' }, 401),
    });
    await (await show(NEW)).choose('PASSED');
    signedIn = true;
    const { chosen, value } = await show(NEW);
    expect([chosen(), value('validUntil')]).toEqual(['PASSED', '2028-03-09']);
  });
});
