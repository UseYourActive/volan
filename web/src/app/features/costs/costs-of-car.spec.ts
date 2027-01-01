import { daysOf, yearsBelow } from './costs-of-car';

/** Every month of these years, as the service names them. */
const monthsOf = (first: number, last: number) =>
  Array.from(
    { length: (last - first + 1) * 12 },
    (_, i) => `${first + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
  );

describe('the days to ask for', () => {
  it.each([
    ['months', '2027-01-15', '2026-02-01', '2027-01-15'],
    ['months', '2026-12-31', '2026-01-01', '2026-12-31'],
    ['months', '2028-02-29', '2027-03-01', '2028-02-29'],
    ['thisYear', '2027-01-15', '2027-01-01', '2027-12-31'],
    ['lastYear', '2027-01-15', '2026-01-01', '2026-12-31'],
    ['everything', '2027-01-15', '1978-01-01', '2027-12-31'],
  ] as const)('%s on %s', (time, today, from, to) => {
    expect(daysOf(time, today)).toEqual({ from, to });
  });
});

describe('the years below the bars', () => {
  it.each([
    [2022, 2027, ['2022', '2023', '2024', '2025', '2026', '2027']],
    [2018, 2027, ['2018', '2020', '2022', '2024', '2026']],
    [2008, 2027, ['2010', '2015', '2020', '2025']],
    [1978, 2027, ['1980', '1990', '2000', '2010', '2020']],
  ])('%i to %i', (first, last, years) => {
    const below = yearsBelow(monthsOf(first, last));
    expect(below.map(({ year }) => year)).toEqual(years);
    for (const { at, year } of below) expect(monthsOf(first, last)[at]).toBe(`${year}-01`);
  });
});
