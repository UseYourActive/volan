import { type Entry, meant, search } from './list-search';

const entry = (name: string, ...searchNames: string[]): Entry => ({ key: name.toLowerCase(), name, searchNames });
const MAKES = [
  entry('Audi', 'Ауди'),
  entry('Mercedes-Benz', 'Мерцедес-Бенц', 'Мерцедес', 'MB'),
  entry('Renault', 'Рено'),
  entry('Saurer'),
  entry('Škoda', 'Шкода'),
  entry('Zaz', 'Заз', 'Таврия'),
];
const names = (text: string) => search(MAKES, text).map(({ name }) => name);

describe('search in a list', () => {
  it.each(['ау', 'АУ', 'ауди'])('finds by a name in Cyrillic: %s', (text) => {
    expect(names(text)).toEqual(['Audi']);
  });

  it.each(['au', 'AU', ' Au '])('puts what begins with the text first, then what has it in the middle: %s', (text) => {
    expect(names(text)).toEqual(['Audi', 'Renault', 'Saurer']);
  });

  it('puts a later entry that begins with the text before an earlier one that only has it', () => {
    expect(names('z')).toEqual(['Zaz', 'Mercedes-Benz']);
  });

  it.each([
    ['skoda', 'Škoda'],
    ['ŠKODA', 'Škoda'],
    ['S\u030Ckoda', 'Škoda'], // the letter and its mark one after the other
    ['mercedes benz', 'Mercedes-Benz'],
    ['mercedesbenz', 'Mercedes-Benz'],
    ['mercedes\u2013benz', 'Mercedes-Benz'], // a longer hyphen
    ['мерцедес бенц', 'Mercedes-Benz'],
    ['benz', 'Mercedes-Benz'],
  ])('marks, spaces and hyphens do not count: %s', (text, name) => {
    expect(names(text)).toEqual([name]);
  });

  it('shows everything in the order of the list for an empty text, and nothing for an unknown one', () => {
    expect(names('')).toEqual(MAKES.map(({ name }) => name));
    expect(names('Toyotta')).toEqual([]);
  });
});

describe('the entry that a text means', () => {
  it.each(['Audi', 'audi ', 'АУДИ'])('is the one with exactly this name: %s', (text) => {
    expect(meant(MAKES, text)?.name).toBe('Audi');
  });

  it.each(['', '-', 'Aud', 'Audi A'])('is none for a part of a name or more than it: "%s"', (text) => {
    expect(meant(MAKES, text)).toBeUndefined();
  });

  it('is none when two have this search name, but an own name decides', () => {
    const models = [entry('Punto', 'Uno'), entry('Punto Evo', 'Punto'), entry('Tipo', 'Uno')];
    expect(meant(models, 'uno')).toBeUndefined();
    expect(meant(models, 'punto')?.name).toBe('Punto');
  });
});
