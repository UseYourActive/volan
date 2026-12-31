import { dayForms, dayIn, type DayForm } from './days';

describe('the form of a column of days', () => {
  it.each<[string[], DayForm[]]>([
    [['2026-12-31', '2026-1-5'], ['YEAR_FIRST']],
    [['03.04.2024', '25.04.2024'], ['DAY_WITH_POINTS']],
    [['3.4.2024'], ['DAY_WITH_POINTS']],
    [['03/04/2024', '25/04/2024'], ['DAY_WITH_SLASHES']],
    [['03/04/2024', '04/25/2024'], ['MONTH_WITH_SLASHES']],
    [['03/04/2024', '', ' ', '25/04/2024'], ['DAY_WITH_SLASHES']],
  ])('%j have one', (cells, forms) => expect(dayForms(cells)).toEqual(forms));

  it('is two when day and month could be swapped everywhere, and the person decides', () => {
    expect(dayForms(['03/04/2024', '05/06/2024'])).toEqual(['DAY_WITH_SLASHES', 'MONTH_WITH_SLASHES']);
  });

  it('is the one that fits most when none fits all', () => {
    const cells = ['25.04.2024', '26.04.2024', '2024-04-27', 'yesterday'];
    expect(dayForms(cells)).toEqual(['DAY_WITH_POINTS']);
    expect(cells.map((cell) => dayIn(cell, 'DAY_WITH_POINTS'))).toEqual([
      '2024-04-25',
      '2024-04-26',
      undefined,
      undefined,
    ]);
  });

  it('is not guessed when two forms fit equally many cells but none fits all', () => {
    expect(dayForms(['25/04/2024', '04/25/2024'])).toEqual(['DAY_WITH_SLASHES', 'MONTH_WITH_SLASHES']);
  });

  it.each([[[]], [['', ' ']], [['31.02.2024', '01.02.24']]])('is none for %j', (cells) =>
    expect(dayForms(cells)).toEqual([]),
  );
});

describe('a day', () => {
  it.each<[string, DayForm]>([
    ['2026-12-31', 'YEAR_FIRST'],
    ['31.12.2026', 'DAY_WITH_POINTS'],
    ['31/12/2026', 'DAY_WITH_SLASHES'],
    ['12/31/2026', 'MONTH_WITH_SLASHES'],
    ['31.12.2026 г.', 'DAY_WITH_POINTS'],
    ['31.12.2026г.', 'DAY_WITH_POINTS'],
    ['31.12.2026 г., 14:05:00', 'DAY_WITH_POINTS'],
    [' 31.12.2026 9:05 ч. ', 'DAY_WITH_POINTS'],
    ['2026-12-31T23:59:59.999', 'YEAR_FIRST'],
    ['12/31/2026, 2:05 PM', 'MONTH_WITH_SLASHES'],
  ])('%j is the last day of 2026', (cell, form) => expect(dayIn(cell, form)).toBe('2026-12-31'));

  it('has one or two digits for day and month', () => {
    expect(dayIn('5.3.2024', 'DAY_WITH_POINTS')).toBe('2024-03-05');
    expect(dayIn('29.2.2024', 'DAY_WITH_POINTS')).toBe('2024-02-29');
  });

  it.each([
    ['a day that does not exist', '31.02.2024'],
    ['a leap day of another year', '29.02.2023'],
    ['a year of two digits', '01.02.24'],
    ['a time that does not exist', '01.02.2024 25:00'],
    ['a time in another zone, where it may be another day', '01.02.2024 23:30Z'],
    ['two days', '01.02.2024 - 02.02.2024'],
    ['no day', 'oil'],
    ['nothing', ''],
  ])('%s is unreadable', (_, cell) => expect(dayIn(cell, 'DAY_WITH_POINTS')).toBeUndefined());
});
