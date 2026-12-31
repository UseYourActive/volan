import { MOST_BYTES, readTable, type Choice, type Table } from './rows';

const utf8 = (text: string) => new TextEncoder().encode(text);
const read = (text: string, choice?: Choice) => readTable(utf8(text), choice);

function tableOf(result: ReturnType<typeof readTable>): Table {
  if ('refused' in result) throw new Error(`refused: ${result.refused}`);
  return result;
}
const table = (text: string, choice?: Choice) => tableOf(read(text, choice));
const cells = (text: string, choice?: Choice) => table(text, choice).rows.map((row) => row.cells);

describe('the letters of a file', () => {
  // "Дата;Гориво", a line break, "05.03.2024;Дизел"
  const windows1251 = Uint8Array.from([
    ...[0xc4, 0xe0, 0xf2, 0xe0, 0x3b, 0xc3, 0xee, 0xf0, 0xe8, 0xe2, 0xee, 0x0a],
    ...[0x30, 0x35, 0x2e, 0x30, 0x33, 0x2e, 0x32, 0x30, 0x32, 0x34, 0x3b, 0xc4, 0xe8, 0xe7, 0xe5, 0xeb],
  ]);
  const text = 'Дата;Гориво\n05.03.2024;Дизел';

  it.each([
    ['UTF-8', utf8(text), 'utf-8'],
    ['UTF-8 with its mark', Uint8Array.from([0xef, 0xbb, 0xbf, ...utf8(text)]), 'utf-8'],
    ['Windows-1251', windows1251, 'windows-1251'],
  ])('%s gives the same Cyrillic texts and is named', (_, bytes, letters) => {
    const result = tableOf(readTable(bytes));
    expect(result.columns).toEqual(['Дата', 'Гориво']);
    expect(result.rows).toEqual([{ line: 2, cells: ['05.03.2024', 'Дизел'] }]);
    expect(result.letters).toBe(letters);
  });

  it('are the ones the caller asks for', () => {
    const asked = tableOf(readTable(utf8(text), { letters: 'windows-1251' }));
    expect(asked.letters).toBe('windows-1251');
    expect(asked.columns[0]).not.toBe('Дата');
    expect(tableOf(readTable(windows1251, { letters: 'utf-8' })).letters).toBe('utf-8');
  });
});

describe('the separator', () => {
  it.each([
    [',', 'date,note\n2024-03-05,"oil; filter\tand more"\n2024-04-05,wash; wax'],
    [';', 'date;litres;note\n05.03.2024;45,5;oil, filter\tand more\n06.04.2024;40,25;wash, wax'],
    ['\t', 'date\tlitres\tnote\n05.03.2024\t45,5\toil, filter; and more\n06.04.2024\t40,25\twash; wax'],
  ])('%j is found, also when the texts hold the other two', (separator, text) => {
    const found = table(text);
    expect(found.separator).toBe(separator);
    expect(found.rows).toHaveLength(2);
    expect(found.wrongRows).toEqual([]);
  });

  it('is the semicolon when every number has a decimal comma', () => {
    expect(cells('litres;price\n45,5;80,10\n40,2;71,30\n')).toEqual([
      ['45,5', '80,10'],
      ['40,2', '71,30'],
    ]);
  });

  it('is the semicolon when a comma separates just as many rows', () => {
    expect(table('date, time;price, all\n1, 2;3,4').separator).toBe(';');
  });

  it('is the one the caller asks for', () => {
    expect(cells('a;b,c\n1;2,3', { separator: ',' })).toEqual([['1;2', '3']]);
  });

  it('is not needed for a single column', () => {
    expect(table('litres\n45\n40').rows).toHaveLength(2);
  });

  it.each([
    ['holds no separator', 'litres\n45\n40'],
    ['holds semicolons only inside quotes', 'note\n"oil; filter"\n"wash; wax"'],
  ])('stays the tab when the file %s', (_, text) => {
    const found = table(text);
    expect(found.separator).toBe('\t');
    expect(found.rows).toHaveLength(2);
  });
});

describe('quotes and rows', () => {
  it('keeps a separator, a doubled quote and a line break inside quotes in one cell, and counts the lines of the file', () => {
    expect(table('name;note\n"a;b";"say ""hi"""\n"two\nlines";"and\r\nthree\n"\nlast;row').rows).toEqual([
      { line: 2, cells: ['a;b', 'say "hi"'] },
      { line: 3, cells: ['two\nlines', 'and\r\nthree\n'] },
      { line: 7, cells: ['last', 'row'] },
    ]);
  });

  it('reads the line ends of Windows, and quotes before them', () => {
    expect(table('a;b\r\n1;"2"\r\n3;\r\n').rows).toEqual([
      { line: 2, cells: ['1', '2'] },
      { line: 3, cells: ['3', ''] },
    ]);
  });

  it('leaves out empty rows but counts their lines; the first other row holds the names', () => {
    const result = table('\n;\n \na;b\n\n1;2\n;\n"";""\n3;4\n\n');
    expect(result.columns).toEqual(['a', 'b']);
    expect(result.rows.map((row) => row.line)).toEqual([6, 9]);
    expect(result.wrongRows).toEqual([]);
  });

  it('reports a row with a missing or an additional cell with its line and reads the others', () => {
    const result = table('a;b;c\n1;2;3\n4;5\n6;7;8;9\n10;11;12');
    expect(result.rows.map((row) => row.line)).toEqual([2, 5]);
    expect(result.wrongRows).toEqual([
      { line: 3, cells: ['4', '5'], why: 'CELLS' },
      { line: 4, cells: ['6', '7', '8', '9'], why: 'CELLS' },
    ]);
  });

  it('reports a row with text behind a closing quote, because nobody knows what was meant', () => {
    const result = table('a;b\n"x"y;1\n""z;1\n"x" ;1\n5" tyre;1');
    expect(result.wrongRows).toEqual([
      { line: 2, cells: ['xy', '1'], why: 'QUOTE' },
      { line: 3, cells: ['z', '1'], why: 'QUOTE' },
    ]);
    expect(result.rows.map((row) => row.cells[0])).toEqual(['x ', '5" tyre']);
  });

  it('leaves formulas and tags the texts they are', () => {
    expect(cells('a;b\n=1+1;<b>')).toEqual([['=1+1', '<b>']]);
  });
});

describe('a file that is refused', () => {
  const largest = (more: number) => {
    const bytes = new Uint8Array(MOST_BYTES + more).fill(0x20);
    bytes.set(utf8('a;b\n1;2\n'));
    return bytes;
  };

  it.each<[string, Uint8Array, object]>([
    ['one of 5 MB and one byte', largest(1), { refused: 'TOO_LARGE' }],
    ['an empty one', utf8(''), { refused: 'NO_ROWS' }],
    ['one with empty rows only', utf8('\n;;\r\n  \n'), { refused: 'NO_ROWS' }],
    ['one with names of columns only', utf8('a;b\n'), { refused: 'NO_ROWS' }],
    ['an .xlsx', Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]), { refused: 'NO_TEXT' }],
    ['one that begins with PK', utf8('PK\u0003\u0004 a;b'), { refused: 'NO_TEXT' }],
    ['a .pdf', utf8('%PDF-1.7\n1;2'), { refused: 'NO_TEXT' }],
    ['one with a byte 0', utf8('a;b\n1;\u0000'), { refused: 'NO_TEXT' }],
    ['one with a quote that never ends', utf8('a;b\n1;2\n3;"4\n5;6'), { refused: 'OPEN_QUOTE', line: 3 }],
  ])('%s has a reason of its own', (_, bytes, refusal) => expect(readTable(bytes)).toEqual(refusal));

  it('is not one of exactly 5 MB', () => {
    expect(tableOf(readTable(largest(0))).rows).toEqual([{ line: 2, cells: ['1', '2'] }]);
  });

  it('has an open quote also when decimal commas behind it would separate the rows as well', () => {
    const rows = Array.from({ length: 20 }, () => '2024-03-05;45,5').join('\n');
    expect(read(`date;litres\n"open;1\n${rows}`)).toEqual({ refused: 'OPEN_QUOTE', line: 2 });
  });
});

/** The same numbers in every run: mulberry32. */
function chance(seed: number): (below: number) => number {
  let state = seed;
  return (below) => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) % below;
  };
}

describe('large and random files', () => {
  it('gives the same cells for 1,000 random tables written as CSV', () => {
    const parts = ['a', 'Ж', '€', '7', ' ', ',', ';', '\t', '"', '\n', '\r\n', '\r', '=1+1', '<b>', '🚗'];
    const separators = [',', ';', '\t'] as const;
    for (let seed = 1; seed <= 1000; seed++) {
      const random = chance(seed);
      const text = () => Array.from({ length: random(6) }, () => parts[random(parts.length)]).join('');
      const columns = 1 + random(5);
      // The first cell is never blank, because empty rows do not count
      const written = Array.from({ length: 2 + random(6) }, () =>
        Array.from({ length: columns }, (_, column) => (column ? text() : `x${text()}`)),
      );
      const separator = separators[random(3)] ?? ',';
      const quote = (cell: string) =>
        /[",;\t\r\n]/.test(cell) || random(2) ? `"${cell.replaceAll('"', '""')}"` : cell;
      const lineEnd = random(2) ? '\n' : '\r\n';
      const csv = written.map((row) => row.map(quote).join(separator)).join(lineEnd) + (random(2) ? lineEnd : '');

      const result = table(csv, { separator });
      expect([result.columns, ...result.rows.map((row) => row.cells)], `seed ${seed}`).toEqual(written);
      expect(result.wrongRows, `seed ${seed}`).toEqual([]);
    }
  });

  it('reads 5 MB with 50,000 rows', () => {
    const row = '05.03.2024;84 650;45,5;72,35;"Test station; Sofia"';
    const lines = Array.from({ length: 50_000 }, () => `${row};${'n'.repeat(102 - row.length)}`);
    const bytes = utf8(['date;km;litres;price;where;note', ...lines].join('\n'));
    expect(bytes.length).toBeGreaterThan(5_000_000);
    const result = tableOf(readTable(bytes));
    expect(result.rows).toHaveLength(50_000);
    expect(result.rows.at(-1)?.line).toBe(50_001);
  });

  it('comes to an end with 5 MB of quotes', () => {
    expect(readTable(new Uint8Array(MOST_BYTES).fill(0x22))).toEqual({ refused: 'NO_ROWS' });
  });

  it('comes to an end with 5 MB of quotes less one, so that the first never ends', () => {
    expect(readTable(new Uint8Array(MOST_BYTES - 1).fill(0x22))).toEqual({ refused: 'OPEN_QUOTE', line: 1 });
  });
});
