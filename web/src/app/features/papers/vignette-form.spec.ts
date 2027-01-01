import { garage, saidOf } from '../../../testing/paper-pages';
import { json, paper } from '../../../testing/server';

const AT = '2027-03-10'; // a Wednesday
const failed = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
const stored = paper({
  kind: 'VIGNETTE',
  validFrom: AT,
  validUntil: '2027-04-09',
  priceCents: 1990,
  vignette: { sort: 'MONTH' },
});

describe('the form of a vignette', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ now: new Date(`${AT}T12:00:00`), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const NEW = { kind: 'VIGNETTE' };

  it('names its kind in the title and asks for four things, for one day also the hour', async () => {
    const { page, labels, choose } = await garage().show(NEW);
    expect(page.querySelector('h1')?.textContent).toBe('Add a vignette');
    expect(labels()).toEqual(['Sort', 'First day', 'Last day', 'Price in euro (optional)']);
    await choose('DAY');
    expect(labels()).toEqual(['Sort', 'First day', 'Hour (optional)', 'Last day', 'Price in euro (optional)']);
    expect(page.querySelector('details')?.open).toBe(false);
  });

  it('an existing one is asked the same', async () => {
    const { page, labels } = await garage({ known: stored }).show();
    expect(page.querySelector('h1')?.textContent).toBe('Change the vignette');
    expect(labels()).toEqual(['Sort', 'First day', 'Last day', 'Price in euro (optional)']);
  });

  it('works out the last day and the price, and leaves a price that was typed', async () => {
    const { questions, show } = garage();
    const { choose, type, value } = await show(NEW);
    await choose('MONTH');
    expect([value('validUntil'), value('price')]).toEqual(['2027-04-09', '19.90']);
    await choose('WEEK');
    expect([value('validUntil'), value('price')]).toEqual(['2027-03-16', '10.00']);
    await type('price', '12');
    await choose('MONTH');
    expect([value('validUntil'), value('price')]).toEqual(['2027-04-09', '12']);
    expect(questions).toEqual(['MONTH', 'WEEK', 'MONTH'].map((sort) => ({ kind: 'VIGNETTE', from: AT, sort })));
  });

  it('leaves a last day that was typed', async () => {
    const { choose, type, value } = await garage().show(NEW);
    await choose('MONTH');
    await type('validUntil', '2027-04-08');
    await choose('WEEK');
    expect([value('validUntil'), value('price')]).toEqual(['2027-04-08', '10.00']);
  });

  it('one that begins today needs one choice and the button', async () => {
    const { body, show } = garage();
    const { choose, send } = await show(NEW);
    await choose('MONTH');
    await send();
    expect(await body()).toEqual({
      kind: 'VIGNETTE',
      validFrom: AT,
      validUntil: '2027-04-09',
      priceCents: 1990,
      vignette: { sort: 'MONTH' },
    });
  });

  it('asks with the hour only for one day, and sends it only then', async () => {
    const { body, questions, show } = garage();
    const { choose, type, send } = await show(NEW);
    await choose('DAY');
    await type('startsAt', '09:30');
    expect(questions.at(-1)).toEqual({ kind: 'VIGNETTE', from: AT, sort: 'DAY', startsAt: '09:30' });
    await send();
    expect((await body())['vignette']).toEqual({ sort: 'DAY', startsAt: '09:30' });
    await choose('WEEK');
    expect(questions.at(-1)).toEqual({ kind: 'VIGNETTE', from: AT, sort: 'WEEK' });
    await send();
    expect((await body())['vignette']).toEqual({ sort: 'WEEK' });
  });

  it('a weekend moves the first day to its Friday and says so; another sort brings the day back', async () => {
    const { questions, show } = garage();
    const { page, choose, value } = await show(NEW);
    await choose('WEEKEND');
    expect([value('validFrom'), value('validUntil')]).toEqual(['2027-03-12', '2027-03-14']);
    expect(page.textContent).toContain('A weekend vignette begins on a Friday: this one on 12 March 2027.');
    expect(questions).toHaveLength(1);
    await choose('WEEK');
    expect([value('validFrom'), value('validUntil')]).toEqual([AT, '2027-03-16']);
    expect(page.textContent).not.toContain('begins on a Friday');
  });

  it('moves a typed Wednesday only when its field is left, and never again after that', async () => {
    const { show } = garage({
      propose: (asked) =>
        json({ validFrom: asked.get('from')! > '2027-03-12' ? '2027-03-19' : '2027-03-12', validUntil: '2027-03-21' }),
    });
    const { choose, field, type, value, settled } = await show({ ...NEW, from: '2027-03-12' });
    await choose('WEEKEND');
    field('validFrom').focus();
    await type('validFrom', '2027-03-17');
    expect(value('validFrom')).toBe('2027-03-17');
    field('validFrom').blur();
    await settled();
    expect(value('validFrom')).toBe('2027-03-19');
    await type('validFrom', '2027-03-18');
    field('validFrom').blur();
    await settled();
    expect(value('validFrom')).toBe('2027-03-18');
  });

  it('without a proposal the person reads so, types the last day and saves', async () => {
    const { body, sent, show } = garage({ propose: failed });
    const { page, choose, field, send, type } = await show(NEW);
    await choose('WEEK');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be worked out. Type them');
    await send();
    expect(sent).toHaveLength(0);
    expect(document.activeElement).toBe(field('validUntil'));
    await type('validUntil', '2027-03-16');
    await send();
    expect(await body()).toEqual({
      kind: 'VIGNETTE',
      validFrom: AT,
      validUntil: '2027-03-16',
      vignette: { sort: 'WEEK' },
    });
  });

  it('a failure leaves no day of an earlier question behind', async () => {
    const { show } = garage({
      propose: (asked) => (asked.get('sort') === 'WEEK' ? failed() : json({ validFrom: AT, validUntil: '2027-04-09' })),
    });
    const { choose, value } = await show(NEW);
    await choose('MONTH');
    await choose('WEEK');
    expect([value('validUntil'), value('price')]).toEqual(['', '']);
  });

  it('of two quick changes the last one counts, also when its answer comes first', async () => {
    const answers: Record<string, (answer: Response) => void> = {};
    const { show } = garage({
      propose: (asked) => new Promise((done) => (answers[asked.get('sort')!] = done)),
    });
    const { choose, value, settled } = await show(NEW);
    await choose('MONTH');
    await choose('WEEK');
    answers['WEEK']!(json({ validFrom: AT, validUntil: '2027-03-16', priceCents: 1000 }));
    await settled();
    answers['MONTH']!(json({ validFrom: AT, validUntil: '2027-04-09', priceCents: 1990 }));
    await settled();
    expect([value('validUntil'), value('price')]).toEqual(['2027-03-16', '10.00']);
  });

  it('is sent only after the answer to the last change', async () => {
    let reply = (_answer: Response): void => undefined;
    const { body, sent, show } = garage({ propose: () => new Promise((done) => (reply = done)) });
    const { choose, send, settled } = await show(NEW);
    await choose('WEEK');
    await send();
    expect(sent).toHaveLength(0);
    reply(json({ validFrom: AT, validUntil: '2027-03-16' }));
    await settled();
    expect((await body())['validUntil']).toBe('2027-03-16');
  });

  it('a choice is needed, and the form goes to it', async () => {
    const { sent, show } = garage();
    const { page, field, send } = await show(NEW);
    await send();
    expect(sent).toHaveLength(0);
    expect(page.textContent).toContain('Choose for how long the vignette is.');
    expect(document.activeElement).toBe(field('sort'));
  });

  it('"More" opens when something in it is wrong', async () => {
    const { sent, show } = garage();
    const { page, choose, field, more, send, settled, type } = await show(NEW);
    await choose('WEEK');
    await more();
    await type('note', 'n'.repeat(201));
    const details = page.querySelector('details')!;
    details.open = false;
    details.dispatchEvent(new Event('toggle'));
    await settled();
    await send();
    expect(sent).toHaveLength(0);
    expect(details.open).toBe(true);
    expect(document.activeElement).toBe(field('note'));
  });

  it.each([
    ['2027-04-01', '2027-04-01'],
    ['2027-03-01', AT],
  ])('renewing one that could begin on %s begins on %s, with the old sort', async (from, begins) => {
    const { questions, show } = garage();
    const { page, chosen, value } = await show({ ...NEW, from, sort: 'MONTH' });
    expect(page.querySelector('h1')?.textContent).toBe('Renew the vignette');
    expect(chosen()).toBe('MONTH');
    expect(value('validFrom')).toBe(begins);
    expect(questions).toEqual([{ kind: 'VIGNETTE', from: begins, sort: 'MONTH' }]);
    expect(value('price')).toBe('19.90');
    expect(sessionStorage, 'nobody typed anything').toHaveLength(0);
  });

  it('saving a known one without a change sends what is stored, also when the price is another one today', async () => {
    const known = { ...stored, validUntil: '2027-04-08', priceCents: 1534, note: 'At the border' };
    const { body, show } = garage({ known });
    const { page, choose, send, value } = await show();
    expect(page.querySelector('details')?.open, 'the note is filled').toBe(true);
    await send();
    expect(await body()).toEqual(saidOf(known));
    await choose('WEEK');
    expect([value('validUntil'), value('price')], 'typed by the person, so they stay').toEqual(['2027-04-08', '15.34']);
  });

  it('a known one with the proposed values follows a change', async () => {
    const { choose, value } = await garage({ known: stored }).show();
    await choose('WEEK');
    expect([value('validUntil'), value('price')]).toEqual(['2027-03-16', '10.00']);
  });

  describe('when the comparison of a known one with its proposal', () => {
    const ordinary = (asked: URLSearchParams) =>
      json({
        validFrom: asked.get('from'),
        ...(asked.get('sort') === 'WEEK'
          ? { validUntil: '2027-03-16', priceCents: 1000 }
          : { validUntil: '2027-04-09', priceCents: 1990 }),
      });
    const values = ['validUntil', 'price'];

    it('fails once, a change compares again and gets the values of the new sort', async () => {
      let asked = 0;
      const { body, show } = garage({ known: stored, propose: (query) => (asked++ ? ordinary(query) : failed()) });
      const { page, choose, send, value } = await show();
      expect(page.querySelector('[role=alert]')).toBeNull();
      await choose('WEEK');
      expect(values.map(value)).toEqual(['2027-03-16', '10.00']);
      await send();
      expect(await body()).toMatchObject({ validUntil: '2027-03-16', priceCents: 1000, vignette: { sort: 'WEEK' } });
    });

    it('fails once, values that the person typed are still known as theirs', async () => {
      let asked = 0;
      const { page, choose, value } = await garage({
        known: { ...stored, priceCents: 1534 },
        propose: (query) => (asked++ ? ordinary(query) : failed()),
      }).show();
      await choose('WEEK');
      expect(values.map(value)).toEqual(['2027-03-16', '15.34']);
      expect(page.querySelector('[role=alert]')).toBeNull();
    });

    it('fails again and again, the stored values stay and the person reads that they are to be checked', async () => {
      let works = false;
      const { page, choose, value } = await garage({
        known: stored,
        propose: (query) => (works || query.get('sort') === 'WEEK' ? ordinary(query) : failed()),
      }).show();
      await choose('WEEK');
      expect(values.map(value)).toEqual(['2027-04-09', '19.90']);
      expect(page.querySelector('[role=alert]')?.textContent).toContain('They are as they were saved: check them.');
      works = true;
      await choose('MONTH');
      await choose('WEEK');
      expect(values.map(value)).toEqual(['2027-03-16', '10.00']);
      expect(page.querySelector('[role=alert]')).toBeNull();
    });

    it('fails while the button waits, nothing is sent before the person has read it', async () => {
      const replies: (() => void)[] = [];
      const { body, sent, show } = garage({
        known: stored,
        propose: () => new Promise((done) => replies.push(() => done(failed()))),
      });
      const { page, choose, send, settled } = await show();
      await choose('WEEK');
      await send();
      replies.forEach((reply) => reply());
      await settled();
      expect(sent).toHaveLength(0);
      expect(page.querySelector('[role=alert]')?.textContent).toContain('check them');
      await send();
      expect(await body()).toMatchObject({ validUntil: '2027-04-09', vignette: { sort: 'WEEK' } });
    });

    it.each([
      ['the proposed values', 1990, '10.00'],
      ['a typed price', 1534, '15.34'],
    ])('is slow, no older value stands beside the new sort, with %s', async (_name, priceCents, price) => {
      const replies: (() => void)[] = [];
      const { choose, settled, value } = await garage({
        known: { ...stored, priceCents },
        propose: (query) => new Promise((done) => replies.push(() => done(ordinary(query)))),
      }).show();
      await choose('WEEK');
      expect(values.map(value)).toEqual(['', '']);
      expect(replies, 'the first comparison is still on its way').toHaveLength(2);
      replies.forEach((reply) => reply());
      await settled();
      expect(values.map(value)).toEqual(['2027-03-16', price]);
    });

    it('fails, one that is not changed is saved as it is stored', async () => {
      const { body, show } = garage({ known: stored, propose: failed });
      await (await show()).send();
      expect(await body()).toEqual(saidOf(stored));
    });
  });

  it('one without a sort can be opened, changed and saved', async () => {
    const { body, questions, show } = garage({ known: { ...stored, vignette: undefined } });
    const { choose, labels, send, type, value } = await show();
    expect(labels()[0]).toBe('Sort (optional)');
    expect([value('validFrom'), value('validUntil'), value('price')]).toEqual([AT, '2027-04-09', '19.90']);
    expect(questions).toHaveLength(0);
    await type('price', '20');
    await send();
    const said = { kind: 'VIGNETTE', validFrom: AT, validUntil: '2027-04-09', priceCents: 2000 };
    expect(await body()).toEqual(said);
    await choose('WEEK');
    await send();
    expect(await body()).toEqual({ ...said, vignette: { sort: 'WEEK' } });
  });

  it('a draft is there again after the sign-in ran out, and only in the form of its kind', async () => {
    const { sent, show } = garage({ save: () => json({ code: 'NOT_SIGNED_IN' }, 401) });
    const before = await show(NEW);
    await before.choose('DAY');
    await before.type('startsAt', '09:30');
    await before.type('price', '5');
    await before.send();

    const inspection = await show({ kind: 'INSPECTION' });
    expect(inspection.page.textContent).not.toContain('We kept what you typed');
    expect(inspection.chosen()).toBeUndefined();

    const { page, chosen, value, choose, send } = await show(NEW);
    expect(page.textContent).toContain('We kept what you typed.');
    expect([chosen(), value('startsAt'), value('validUntil'), value('price')]).toEqual([
      'DAY',
      '09:30',
      '2027-03-11',
      '5',
    ]);
    await send();
    const keys = sent.map((request) => request.headers.get('Idempotency-Key'));
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    await choose('WEEK');
    expect([value('validUntil'), value('price')], 'the typed price stays').toEqual(['2027-03-16', '5']);
  });

  describe('while an answer is on its way', () => {
    /** Answers only what is let through. */
    const slowly = () => {
      const waiting: (() => void)[] = [];
      let held = false;
      const settings = {
        propose: (asked: URLSearchParams) => {
          const week = asked.get('sort') === 'WEEK';
          const answer = json({
            validFrom: asked.get('from'),
            validUntil: week ? '2027-03-16' : '2027-04-09',
            priceCents: week ? 1000 : 1990,
          });
          return held ? new Promise<Response>((done) => waiting.push(() => done(answer))) : answer;
        },
      };
      return { settings, hold: () => (held = true), release: () => ((held = false), waiting.forEach((go) => go())) };
    };
    const SLOW = 350;
    const wait = () => new Promise((done) => setTimeout(done, SLOW));

    it('shows no day of the earlier question, and says so when it is slow', async () => {
      const { settings, hold, release } = slowly();
      const { page, choose, value, settled } = await garage(settings).show(NEW);
      await choose('MONTH');
      hold();
      await choose('WEEK');
      expect([value('validUntil'), value('price')]).toEqual(['', '']);
      expect(page.textContent, 'a quick answer makes nothing jump').not.toContain('Working out');
      await wait();
      await settled();
      expect(page.textContent).toContain('Working out the days and the price');
      release();
      await settled();
      expect(page.textContent).not.toContain('Working out');
      expect([value('validUntil'), value('price')]).toEqual(['2027-03-16', '10.00']);
    });

    it('the button says why it waits', async () => {
      const { settings, hold, release } = slowly();
      const { sent, show } = garage(settings);
      const { page, choose, send, settled } = await show(NEW);
      const button = () => page.querySelector('button[type=submit]')?.textContent.trim();
      hold();
      await choose('WEEK');
      await send();
      expect(button()).toBe('Working it out');
      release();
      await settled();
      expect(button()).toBe('Add the paper');
      expect(sent).toHaveLength(1);
    });

    it('nobody waits for it when everything it fills was typed', async () => {
      const { settings, hold } = slowly();
      const { body, show } = garage(settings);
      const { choose, send, type } = await show(NEW);
      hold();
      await choose('WEEK');
      await type('validUntil', '2027-03-15');
      await type('price', '9');
      await send();
      expect(await body()).toMatchObject({ validUntil: '2027-03-15', priceCents: 900 });
    });

    it('a weekend still waits for its first day', async () => {
      const { settings, hold } = slowly();
      const { sent, show } = garage(settings);
      const { choose, send, type } = await show(NEW);
      hold();
      await choose('WEEKEND');
      await type('validUntil', '2027-03-15');
      await type('price', '9');
      await send();
      expect(sent).toHaveLength(0);
    });

    it.each([
      ['another sort before', ['MONTH', 'WEEK']],
      ['only this sort', ['WEEK']],
      ['the same sort before', ['WEEK', 'MONTH', 'WEEK']],
    ])('a page that goes away then asks again when it is back, with %s', async (_name, sorts) => {
      const { settings, hold, release } = slowly();
      const { body, questions, show } = garage(settings);
      const before = await show(NEW);
      for (const sort of sorts.slice(0, -1)) await before.choose(sort);
      hold();
      await before.choose(sorts.at(-1)!);
      release();
      const asked = questions.length;

      const { page, chosen, send, value } = await show(NEW);
      expect(page.textContent).toContain('We kept what you typed.');
      expect(chosen()).toBe('WEEK');
      expect(questions.length).toBe(asked + 1);
      expect([value('validUntil'), value('price')]).toEqual(['2027-03-16', '10.00']);
      await send();
      expect(await body()).toMatchObject({ validUntil: '2027-03-16', priceCents: 1000, vignette: { sort: 'WEEK' } });
    });
  });

  it('asks again when the sign-in ran out at the proposal, and leaves what was typed', async () => {
    let signedIn = true;
    const { show } = garage({
      propose: (asked) =>
        signedIn
          ? json({ validFrom: asked.get('from'), validUntil: '2027-03-16', priceCents: 1000 })
          : json({ code: 'NOT_SIGNED_IN' }, 401),
    });
    const before = await show(NEW);
    await before.type('price', '5');
    signedIn = false;
    await before.choose('WEEK');
    signedIn = true;
    const { chosen, value } = await show(NEW);
    expect([chosen(), value('validUntil'), value('price')]).toEqual(['WEEK', '2027-03-16', '5']);
  });

  it('asks nothing again for a draft whose question was answered', async () => {
    const { questions, show } = garage();
    await (await show(NEW)).choose('WEEK');
    const { value } = await show(NEW);
    expect(value('validUntil')).toBe('2027-03-16');
    expect(questions).toHaveLength(1);
  });
});
