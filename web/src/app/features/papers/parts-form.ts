import { computed, Directive, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { AbstractControl, FormControl, NonNullableFormBuilder, ValidatorFn } from '@angular/forms';
import { merge } from 'rxjs';
import type { Payment } from '../../core/api/api';
import { dayAfter, hasPossibleYear } from '../../shared/day';
import type { PartRow } from './parts-field';
import { type Part, PARTS, ProposingForm } from './proposing-form';

const PAID = ['paid1', 'paid2', 'paid3', 'paid4'] as const;
type Values = { insurer?: string } & Record<
  Part | 'parts' | 'validFrom' | 'validUntil' | 'discountUntil' | 'discountPercent',
  string
> &
  Record<(typeof PAID)[number], boolean>;

const textIn = (form: AbstractControl, name: string) => ((form.get(name)?.value ?? '') as string).trim();

/** A part comes after the one before it, and none before the paper begins. */
function earliest(at: number, days: (name: string) => string): string {
  const [first, before] = [days('validFrom'), at > 0 ? days(PARTS[at - 1] ?? '') : ''];
  return hasPossibleYear(before) && before >= first ? dayAfter(before) : first;
}

/** Looks only at the parts of the chosen number: the others are not on the page and not sent. */
const possiblePart =
  (at: number, untilTheEnd: boolean): ValidatorFn =>
  ({ parent, value }: AbstractControl<string>) => {
    if (!parent || at >= Number(textIn(parent, 'parts'))) return null;
    if (!value) return { missing: true };
    if (!hasPossibleYear(value)) return { year: true };
    const [least, last] = [earliest(at, (name) => textIn(parent, name)), textIn(parent, 'validUntil')];
    if (hasPossibleYear(least) && value < least) return { early: true };
    return untilTheEnd && hasPossibleYear(last) && value > last ? { late: true } : null;
  };

/** What the person said themselves about the parts: with one of these, "More" is open from the beginning. */
export const OWN_PARTS = ['part1IsOwn', 'part2IsOwn', 'part3IsOwn', 'part4IsOwn', 'paidIsOwn'] as const;

/**
 * The days of the parts, and which are paid.
 * @param untilTheEnd no part can be due after the last day of the paper
 */
export const partControls = (build: NonNullableFormBuilder, untilTheEnd: boolean) => ({
  part1: ['', possiblePart(0, untilTheEnd)],
  part2: ['', possiblePart(1, untilTheEnd)],
  part3: ['', possiblePart(2, untilTheEnd)],
  part4: ['', possiblePart(3, untilTheEnd)],
  paid1: build.control(false),
  paid2: build.control(false),
  paid3: build.control(false),
  paid4: build.control(false),
  part1IsOwn: build.control(false),
  part2IsOwn: build.control(false),
  part3IsOwn: build.control(false),
  part4IsOwn: build.control(false),
  paidIsOwn: build.control(false),
});

/** An insurance or a tax: it is paid in parts, and the service proposes their days. */
@Directive()
export abstract class PartsForm extends ProposingForm {
  /** The values of the form now. */
  protected readonly values = signal<Values | undefined>(undefined);
  protected readonly count = computed(() => Number(this.values()?.parts ?? 0));
  /** One from before there were parts can stay without them. */
  protected needsParts = true;
  private stored: readonly Payment[] = [];
  private checking = false;

  /** The days on which the parts are due, or nothing while one is missing. */
  protected readonly days = computed<string[]>(() => {
    const values = this.values();
    const days = values ? PARTS.slice(0, this.count()).map((name) => values[name]) : [];
    return days.every(hasPossibleYear) ? days : [];
  });
  protected readonly toPay = computed(() =>
    this.days().length
      ? this.t().paperForm.toPay(this.language.list(this.days().map((day) => this.language.day(day))))
      : '',
  );
  protected readonly rows = computed<PartRow[]>(() => {
    const values = this.values();
    if (!values) return [];
    const { part, partPaid } = this.t().paperForm;
    return PARTS.slice(0, this.count()).map((name, at) => ({
      name,
      day: this.form.get(name) as FormControl<string>,
      paid: this.form.get(PAID[at] ?? '') as FormControl<boolean>,
      label: part(at + 1, this.count()),
      paidLabel: partPaid(at + 1, this.count()),
      notBefore: earliest(at, (other) => values[other as Part]),
      notAfter: values.validUntil,
    }));
  });

  /** The first values of the parts of this paper. */
  protected partsOf(payments: readonly Payment[] = [], possible: readonly string[]): Partial<Values> {
    this.stored = payments;
    const parts = String(payments.length);
    const known = possible.includes(parts);
    this.needsParts = !!this.draft() || known;
    if (!known) return { parts: this.draft() ? '1' : '' };
    return {
      parts,
      ...(Object.fromEntries(
        payments.flatMap(({ dueOn, paid }, at) => [
          [PARTS[at], dueOn],
          [PAID[at], paid],
        ]),
      ) as Partial<Values>),
    };
  }

  protected override start(): void {
    super.start();
    const all = ['validFrom', 'validUntil', 'year', 'parts', ...PARTS].flatMap((name) => this.form.get(name) ?? []);
    const check = () => {
      if (this.checking) return;
      this.checking = true; // each of them says so, which would lead here again
      for (const field of all) field.updateValueAndValidity();
      this.checking = false;
    };
    const look = () => this.values.set(this.form.getRawValue() as Values);
    let before = textIn(this.form, 'parts');
    this.form
      .get('parts')
      ?.valueChanges.pipe(takeUntilDestroyed(this.leaving))
      .subscribe((parts: string) => {
        if (parts !== before) this.otherParts(Number(parts));
        before = parts;
      });
    merge(...all.map((field) => field.valueChanges))
      .pipe(takeUntilDestroyed(this.leaving))
      .subscribe(check);
    this.form.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe(look);
    check();
    look();
  }

  /** Without a chosen number what was stored stays. */
  protected payments(): { payments?: Payment[] } {
    const values = this.form.getRawValue() as Values;
    const count = Number(values.parts);
    const payments = count
      ? PARTS.slice(0, count).map((name, at) => ({ dueOn: values[name], paid: values[PAID[at] ?? 'paid1'] }))
      : [...this.stored];
    return payments.length ? { payments } : {};
  }

  protected paidTicked(): void {
    this.form.get('paidIsOwn')?.setValue(true);
  }

  /** They are other parts, so what was paid of the old ones says nothing about them, except the first. */
  private otherParts(count: number): void {
    const known = count === this.stored.length;
    PAID.slice(1).forEach((name, at) => this.form.get(name)?.setValue(known && !!this.stored[at + 1]?.paid));
  }
}
