import { fittingForms } from './fitting';

export type DecimalSign = ',' | '.';

/** How many places the smallest part has: thousandths of a litre, cents, whole kilometres. */
export const PLACES = { amount: 3, money: 2, distance: 0 } as const;

const UNIT = String.raw`(?:€|EUR|BGN|лв\.?|l|л\.?|km|км\.?)`;
const WITH_UNIT = new RegExp(String.raw`^(?:${UNIT}\s*(?<behind>\d.*)|(?<before>.*\d)\s*${UNIT})$`, 'i');

/** Thousands stand in groups of three, with the same sign between all of them; "0,500" is never five hundred. */
const numberWith = (decimal: string, thousands: string) =>
  new RegExp(
    String.raw`^(?<whole>\d+|[1-9]\d{0,2}(?:(?<sign>[${thousands} ])\d{3})(?:\k<sign>\d{3})*)(?:${decimal}(?<parts>\d+))?$`,
  );
const PATTERNS: Record<DecimalSign, RegExp> = { ',': numberWith(',', '.'), '.': numberWith(String.raw`\.`, ',') };
const SIGNS: readonly DecimalSign[] = [',', '.'];

/** The decimal signs a column can have. Two when both read every cell: "1,234" is one and a bit, or over a thousand. */
export const decimalSigns = (cells: readonly string[]): DecimalSign[] =>
  fittingForms(cells, SIGNS, (cell, sign) => partsIn(cell, sign, PLACES.amount) !== undefined);

/**
 * The number of a cell in whole parts: "45,5" with three places is 45500. More places are rounded, a half up, on the
 * digits, because 1.005 * 100 is not 100.5. Undefined when it is no number, or too large to be counted exactly.
 */
export function partsIn(cell: string, sign: DecimalSign, places: number): number | undefined {
  // Excel and browsers write a no-break, thin or narrow space between thousands
  const trimmed = cell.trim().replace(/[\u00a0\u2009\u202f]/g, ' ');
  const { behind, before } = WITH_UNIT.exec(trimmed)?.groups ?? {};
  const { whole, parts = '' } = PATTERNS[sign].exec(behind ?? before ?? trimmed)?.groups ?? {};
  if (whole === undefined) return undefined;
  const kept = Number(whole.replace(/\D/g, '') + parts.slice(0, places).padEnd(places, '0'));
  const rounded = kept + (Number(parts[places] ?? 0) >= 5 ? 1 : 0);
  return Number.isSafeInteger(rounded) ? rounded : undefined;
}

/**
 * Cents in leva into cents in euro, at the fixed rate of 1.95583, rounded to the nearest. In whole numbers; exactly a half
 * cannot come out, because the rate has an odd last digit.
 */
export const euroCentsOf = (levaCents: number): number =>
  Number((BigInt(levaCents) * 200_000n + 195_583n) / (2n * 195_583n));
