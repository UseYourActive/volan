import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  type OnInit,
  output,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, type ValidatorFn } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import type { Paper, PaperDetails, PaperKind } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { hasPossibleYear, yearFrom } from '../../shared/day';
import { type Draft, DraftNote } from '../../shared/draft';
import { Problem } from '../../shared/problem';
import { KINDS } from './papers-of-car';

const HIGHEST_PRICE = 10_000_000;
const LONGEST_NOTE = 200;

/** Spaces at the ends do not count, because they are not sent. */
const textOf = (field: AbstractControl) => (field.value as string).trim();

/** What was typed in cents, or undefined when it is no amount. A comma and a point both separate the cents. */
function centsOf(text: string): number | undefined {
  const [, euros, cents = ''] = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.replace(/\s/g, '')) ?? [];
  return euros === undefined ? undefined : Number(euros) * 100 + Number(cents.padEnd(2, '0'));
}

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

/** What a person says about a paper, new or known. The page around it sends it and says what became of it. */
@Component({
  selector: 'app-paper-form',
  imports: [
    DraftNote,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    Problem,
    ReactiveFormsModule,
  ],
  templateUrl: './paper-form.html',
  styleUrl: './paper-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaperForm implements OnInit {
  private readonly build = inject(NonNullableFormBuilder);
  private readonly leaving = inject(DestroyRef);
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;

  /** What the form is filled with, once: a later value does not overwrite what was typed. */
  readonly paper = input<Partial<Paper>>({});
  /** Keeps what is typed, only for a new paper: over a known one it could write what is old. */
  readonly draft = input<Draft>();
  readonly button = input.required<string>();
  readonly working = input(false);
  readonly problem = input<unknown>();
  /** Only what is right, without the fields that are empty. */
  readonly send = output<PaperDetails>();
  /** The person discarded what was typed. */
  readonly discarded = output();

  protected readonly form = this.build.group({
    kind: this.build.control<PaperKind | ''>('', [needed]),
    validFrom: ['', [needed, possibleYear]],
    validUntil: ['', [needed, possibleYear, notBeforeTheFirst]],
    price: ['', [amount]],
    note: ['', [shortEnough]],
  });
  protected readonly kinds = KINDS;
  /** The last day follows the first one, until the person says something else. Never for a known paper. */
  private follows = false;
  /** In the order they are shown. */
  private readonly fields = viewChildren<unknown, ElementRef<HTMLElement>>('field', { read: ElementRef });

  ngOnInit(): void {
    const { kind = '', validFrom = '', validUntil = '', priceCents, note } = this.paper();
    this.form.setValue({
      kind,
      validFrom,
      validUntil,
      price: typeof priceCents === 'number' ? this.language.moneyToType(priceCents) : '',
      note: note ?? '',
    });
    const draft = this.draft();
    draft?.open(this.form);
    this.follows = !!draft && !draft.told();
    this.form.controls.validFrom.valueChanges
      .pipe(takeUntilDestroyed(this.leaving))
      .subscribe((first) => this.firstDayChanged(first));
  }

  protected lastDayTyped(): void {
    this.follows = false;
  }

  protected empty(): void {
    this.follows = true;
    this.discarded.emit();
    this.fields()[0]?.nativeElement.focus(); // the button that had the focus is gone
  }

  protected check(): void {
    if (this.working()) return;
    const { kind, validFrom, validUntil, price, note } = this.form.controls;
    const wrong = [kind, validFrom, validUntil, price, note].findIndex((field) => field.invalid);
    if (wrong >= 0 || !kind.value) {
      this.form.markAllAsTouched();
      this.fields()[wrong]?.nativeElement.focus();
      return;
    }
    this.send.emit({
      kind: kind.value,
      validFrom: validFrom.value,
      validUntil: validUntil.value,
      ...(textOf(price) && { priceCents: centsOf(textOf(price)) }),
      ...(textOf(note) && { note: textOf(note) }),
    });
  }

  private firstDayChanged(first: string): void {
    const { validUntil } = this.form.controls;
    const proposed = hasPossibleYear(first) ? yearFrom(first) : '';
    if (this.follows && hasPossibleYear(proposed)) validUntil.setValue(proposed);
    else validUntil.updateValueAndValidity(); // whether it is too early depends on the first day
  }
}
