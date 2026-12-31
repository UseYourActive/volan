import { decimalSigns, euroCentsOf, partsIn, PLACES, type DecimalSign } from './numbers';

describe('the decimal sign of a column', () => {
  it.each<[string[], DecimalSign[]]>([
    [['1,234'], [',', '.']],
    [['1,234', '45,5'], [',']],
    [['1,234', '', '1,234.50'], ['.']],
    [['0,500'], [',']],
    [
      ['45', '50'],
      [',', '.'],
    ],
    [['45,5', '46,5', '47.5'], [',']],
    [['oil', ''], []],
  ])('%j fits %j', (cells, signs) => expect(decimalSigns(cells)).toEqual(signs));

  it('changes what "1,234" means, so it is never chosen here', () => {
    expect(partsIn('1,234', ',', PLACES.amount)).toBe(1234);
    expect(partsIn('1,234', '.', PLACES.amount)).toBe(1_234_000);
  });
});

describe('a number', () => {
  it.each(['1.234,56', '1 234,56', '1\u00a0234,56', '1\u202f234,56', '1\u2009234,56', '1234,56 лв.', '1234,56'])(
    '"%s" is 123456 cents with the decimal comma',
    (cell) => expect(partsIn(cell, ',', PLACES.money)).toBe(123_456),
  );

  it.each(['45 €', '€45', 'EUR 45', '45 eur', '45 лв', '45лв.', '45 BGN', '45 l', '45 L', '45 л.', '45 km', '45 км'])(
    '"%s" is 45',
    (cell) => expect(partsIn(cell, ',', 0)).toBe(45),
  );

  it.each(['1,23,456', '-5', '−5', '+5', '1.234 567', '12 34', '1.2345,6', '4,5,6', '5,', ',5', '1e3', '€ 5 лв.'])(
    '"%s" is unreadable with both signs',
    (cell) => expect(decimalSigns([cell])).toEqual([]),
  );

  it.each(['', 'oil', '€', 'mi 5', '5 mi', '٤٥', '99999999999999999999'])('"%s" is unreadable', (cell) =>
    expect(partsIn(cell, '.', PLACES.money)).toBeUndefined(),
  );

  it.each<[string, DecimalSign, number, number]>([
    ['1.005', '.', PLACES.money, 101],
    ['1.0049', '.', PLACES.money, 100],
    ['0.999', '.', PLACES.money, 100],
    ['45,1234', ',', PLACES.amount, 45_123],
    ['45,1235', ',', PLACES.amount, 45_124],
    ['84650,4', ',', PLACES.distance, 84_650],
    ['84 650,5', ',', PLACES.distance, 84_651],
    ['7', ',', PLACES.amount, 7000],
  ])('"%s" with %j and %i places is %i', (cell, sign, places, parts) =>
    expect(partsIn(cell, sign, places)).toBe(parts),
  );
});

describe('leva', () => {
  it.each([
    [10_000, 5113],
    [196, 100],
    [195, 100],
    [1, 1],
    [0, 0],
    [195_583, 100_000],
  ])('%i cents are %i cents in euro', (leva, euro) => expect(euroCentsOf(leva)).toBe(euro));

  it('are never more than half a cent away', () => {
    for (let leva = 0; leva <= 100_000; leva += 7) {
      expect(Math.abs(leva * 100_000 - euroCentsOf(leva) * 195_583)).toBeLessThan(195_583 / 2);
    }
  });
});
