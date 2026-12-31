import { dayAfter, daysFrom, isDay, today, todayInBulgaria, yearFrom } from './day';

describe('day', () => {
  afterEach(() => vi.useRealTimers());

  it('counts whole days over both changes of summer time', () => {
    expect(daysFrom('2027-03-27', '2027-03-29')).toBe(2);
    expect(daysFrom('2026-10-24', '2026-10-26')).toBe(2);
    expect(daysFrom('2026-10-26', '2026-10-24')).toBe(-2);
    expect(dayAfter('2026-10-25')).toBe('2026-10-26');
    expect(dayAfter('2026-12-31')).toBe('2027-01-01');
  });

  it.each([
    ['2027-04-01', '2028-03-31'],
    ['2026-01-01', '2026-12-31'],
    ['2027-03-01', '2028-02-29'],
    ['2028-02-29', '2029-02-28'],
  ])('a year from %s ends on %s', (first, last) => {
    expect(yearFrom(first)).toBe(last);
  });

  it('knows what is a day that the service takes', () => {
    expect(['1900-01-01', '2028-02-29', '9999-12-31'].every(isDay)).toBe(true);
    for (const wrong of [undefined, '', 'tomorrow', '2027-02-29', '2027-13-01', '1899-12-31', '0027-04-01', '2027-4-1'])
      expect(isDay(wrong), wrong).toBe(false);
  });

  it.each([
    ['2026-12-30T21:59:00Z', '2026-12-30'],
    ['2026-12-30T22:00:00Z', '2026-12-31'],
    ['2026-07-01T21:00:00Z', '2026-07-02'],
  ])('at %s it is %s in Bulgaria, wherever the person is', (now, day) => {
    vi.useFakeTimers({ now: new Date(now) });
    expect(todayInBulgaria()).toBe(day);
  });

  it('today is the day on the clock of the person, just after and just before midnight', () => {
    for (const time of [new Date(2026, 11, 31, 0, 30), new Date(2026, 11, 31, 23, 30)]) {
      vi.useFakeTimers({ now: time });
      expect(today()).toBe('2026-12-31');
    }
  });
});
