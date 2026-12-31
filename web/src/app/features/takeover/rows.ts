/** A CSV file into rows and columns. What cannot be read for certain is reported, never guessed. */

export const MOST_BYTES = 5 * 1024 * 1024;

export type Letters = 'utf-8' | 'windows-1251';
export type Separator = '\t' | ';' | ',';

export interface Row {
  /** Where the row begins in the file; the first line is 1. A cell with line breaks takes several lines. */
  readonly line: number;
  readonly cells: readonly string[];
}

export interface WrongRow extends Row {
  /** CELLS: more or fewer cells than there are columns. QUOTE: text stands behind a closing quote. */
  readonly why: 'CELLS' | 'QUOTE';
}

export interface Table {
  readonly letters: Letters;
  readonly separator: Separator;
  readonly columns: readonly string[];
  readonly rows: readonly Row[];
  readonly wrongRows: readonly WrongRow[];
}

/** NO_ROWS also when there are only the names of the columns. The line is where the quote that never ends begins. */
export type Refusal =
  { readonly refused: 'TOO_LARGE' | 'NO_TEXT' | 'NO_ROWS' } | { readonly refused: 'OPEN_QUOTE'; readonly line: number };

/** What the person chose instead of what was found. */
export interface Choice {
  readonly letters?: Letters;
  readonly separator?: Separator;
}

/** When two separate equally many rows, the first one here counts: it is the rarer one inside a text. */
const SEPARATORS = ['\t', ';', ','] as const satisfies readonly Separator[];

export function readTable(bytes: Uint8Array, choice: Choice = {}): Table | Refusal {
  if (bytes.length > MOST_BYTES) return { refused: 'TOO_LARGE' };
  if (isNoText(bytes)) return { refused: 'NO_TEXT' };
  const { text, letters } = decode(bytes, choice.letters);
  const { separator, rows, openQuote } = choice.separator ? split(text, choice.separator) : bestSplit(text);
  if (openQuote !== undefined) return { refused: 'OPEN_QUOTE', line: openQuote };
  const [names, ...others] = rows;
  if (!names || !others.length) return { refused: 'NO_ROWS' };

  const good: Row[] = [];
  const wrongRows: WrongRow[] = [];
  for (const { line, cells, textBehindQuote } of others) {
    if (textBehindQuote) wrongRows.push({ line, cells, why: 'QUOTE' });
    else if (cells.length !== names.cells.length) wrongRows.push({ line, cells, why: 'CELLS' });
    else good.push({ line, cells });
  }
  return { letters, separator, columns: names.cells, rows: good, wrongRows };
}

function isNoText(bytes: Uint8Array): boolean {
  const start = String.fromCharCode(...bytes.subarray(0, 4));
  return start.startsWith('PK') || start === '%PDF' || bytes.includes(0);
}

/** Letters that were chosen are used even when they do not fit; the person sees the result and can choose again. */
function decode(bytes: Uint8Array, chosen?: Letters): { text: string; letters: Letters } {
  if (chosen) return { text: new TextDecoder(chosen).decode(bytes), letters: chosen };
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), letters: 'utf-8' };
  } catch {
    return { text: new TextDecoder('windows-1251').decode(bytes), letters: 'windows-1251' };
  }
}

interface SplitRow extends Row {
  readonly textBehindQuote: boolean;
}

interface Split {
  readonly separator: Separator;
  readonly rows: readonly SplitRow[];
  /** The line of a quote that never ends. */
  readonly openQuote: number | undefined;
}

/** The separator that gives the same number of columns, at least two, in the most rows. */
function bestSplit(text: string): Split {
  const [first, ...others] = SEPARATORS;
  // One that is not in the text gives no row two cells, so it can never win: reading a large file for it is lost time
  return others
    .filter((separator) => text.includes(separator))
    .map((separator) => split(text, separator))
    .reduce((best, next) => (evenRows(next) > evenRows(best) ? next : best), split(text, first));
}

function evenRows({ rows }: Split): number {
  const rowsWith = new Map<number, number>();
  for (const { cells } of rows) {
    if (cells.length > 1) rowsWith.set(cells.length, (rowsWith.get(cells.length) ?? 0) + 1);
  }
  return Math.max(0, ...rowsWith.values());
}

/**
 * Behind a quote that never ends, quotes mean nothing any more: the rows after it still show which separator the file
 * has. Empty rows are left out.
 */
function split(text: string, separator: Separator): Split {
  const rows: SplitRow[] = [];
  let openQuote: number | undefined;
  let line = 1;
  let firstLine = 1;
  let cells: string[] = [];
  let textBehindQuote = false;
  // Every turn reads one cell and goes behind the sign that ends it, so it always moves on
  let at = 0;
  while (at <= text.length) {
    const cell = readCell(text, at, separator, openQuote === undefined);
    if (cell.quoteIsOpen) openQuote = line;
    cells.push(cell.text);
    textBehindQuote ||= cell.textBehindQuote;
    line += cell.lineBreaks;
    at = cell.end + 1;
    if (text[cell.end] === separator) continue;
    line++;
    if (cells.some((filled) => filled.trim())) rows.push({ line: firstLine, cells, textBehindQuote });
    firstLine = line;
    cells = [];
    textBehindQuote = false;
  }
  return { separator, rows, openQuote };
}

interface Cell {
  readonly text: string;
  /** Where the separator or the line break stands that ends it, or the end of the file. */
  readonly end: number;
  readonly lineBreaks: number;
  readonly textBehindQuote: boolean;
  readonly quoteIsOpen: boolean;
}

/** Quotes as in RFC 4180; one in the middle of a cell is a letter like any other. */
function readCell(text: string, from: number, separator: Separator, withQuotes: boolean): Cell {
  const quoted = withQuotes && text[from] === '"';
  const quote = quoted ? closingQuote(text, from + 1) : undefined;
  const inside = quote === undefined ? '' : text.slice(from + 1, quote);
  const behind = quote === undefined ? from : quote + 1;
  let end = behind;
  while (end < text.length && text[end] !== separator && text[end] !== '\n') end++;
  const windowsLine = text[end] === '\n' && end > behind && text[end - 1] === '\r';
  const rest = text.slice(behind, windowsLine ? end - 1 : end);
  return {
    text: inside.replaceAll('""', '"') + rest,
    end,
    lineBreaks: inside.split('\n').length - 1,
    textBehindQuote: quote !== undefined && rest.trim() !== '',
    quoteIsOpen: quoted && quote === undefined,
  };
}

/** Where the quote ends that began before `from`; a doubled one stands for a quote in the text. */
function closingQuote(text: string, from: number): number | undefined {
  let at = text.indexOf('"', from);
  while (at >= 0 && text[at + 1] === '"') at = text.indexOf('"', at + 2);
  return at < 0 ? undefined : at;
}
