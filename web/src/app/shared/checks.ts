import type { AbstractControl, ValidatorFn } from '@angular/forms';
import { hasPossibleYear } from './day';
import { partsOf } from './decimal';

/** What the forms of fills and expenses ask of a field in the same way. */
const MOST_KILOMETRES = 2_000_000;

export const within = (value: number | undefined, least: number, most: number): number | undefined =>
  value !== undefined && value >= least && value <= most ? value : undefined;

/** The kilometres that were typed, or undefined when the service would not take them. */
export const kilometresOf = (text: string): number | undefined => within(partsOf(text, 0), 0, MOST_KILOMETRES);

export const needed: ValidatorFn = ({ value }) => (value ? null : { missing: true });

export const readable =
  (read: (text: string) => number | undefined): ValidatorFn =>
  ({ value }: AbstractControl<string>) =>
    read(value) === undefined ? { wrong: true } : null;

/** A day that has come. `today` is asked at every check: the form can be open past midnight. */
export const possibleDay =
  (today: () => string): ValidatorFn =>
  ({ value }: AbstractControl<string>) => {
    if (!value) return { missing: true };
    if (!hasPossibleYear(value)) return { year: true };
    return value > today() ? { late: true } : null;
  };
