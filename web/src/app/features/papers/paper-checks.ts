import type { AbstractControl, ValidatorFn } from '@angular/forms';
import { hasPossibleYear } from '../../shared/day';
import { partsOf } from '../../shared/decimal';

/** What the forms of all kinds of papers ask of a field in the same way. */
const HIGHEST_PRICE = 10_000_000;
const LONGEST_NOTE = 200;

/** Spaces at the ends do not count, because they are not sent. */
export const textOf = (field: AbstractControl): string => (field.value as string).trim();
export const centsOf = (text: string): number | undefined => partsOf(text, 2);

const needed: ValidatorFn = (field) => (textOf(field) ? null : { missing: true });
const possibleYear: ValidatorFn = (field) => (!textOf(field) || hasPossibleYear(textOf(field)) ? null : { year: true });
/** Only when the first day is one: otherwise that one is wrong and not this. */
const notBeforeTheFirst: ValidatorFn = (field) => {
  const first = (field.parent?.get('validFrom')?.value ?? '') as string;
  return textOf(field) && hasPossibleYear(first) && textOf(field) < first ? { early: true } : null;
};
const amount: ValidatorFn = (field) =>
  !textOf(field) || (centsOf(textOf(field)) ?? Infinity) <= HIGHEST_PRICE ? null : { amount: true };
const shortEnough: ValidatorFn = (field) => (textOf(field).length > LONGEST_NOTE ? { long: true } : null);

export const FIRST_DAY = [needed, possibleYear];
export const LAST_DAY = [needed, possibleYear, notBeforeTheFirst];
export const PRICE = [amount];
export const NOTE = [shortEnough];
