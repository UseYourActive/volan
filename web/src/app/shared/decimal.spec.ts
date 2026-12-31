import { partsOf } from './decimal';

describe('partsOf', () => {
  it.each([
    ['45,5', 45_500],
    ['45.5', 45_500],
    ['45', 45_000],
    ['0.001', 1],
    ['1,005', 1005],
    [' 1 000,250 ', 1_000_250],
    ['007', 7000],
  ])('"%s" is %s thousandths', (text, parts) => expect(partsOf(text, 3)).toBe(parts));

  it.each(['', '4.5.5', '4,5.5', 'abc', '45l', '-1', '+1', '1e3', '.5', '5.', '1.2345', '٤٥'])(
    '"%s" is no amount',
    (text) => expect(partsOf(text, 3)).toBeUndefined(),
  );

  it('has as many places as are asked for', () => {
    expect(partsOf('62,4', 2)).toBe(6240);
    expect(partsOf('62.405', 2)).toBeUndefined();
    expect(partsOf('84650', 0)).toBe(84_650);
    expect(partsOf('84650.5', 0)).toBeUndefined();
  });
});
