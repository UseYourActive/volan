import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  type OnInit,
  output,
  viewChildren,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, type ValidatorFn } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import type { Expense, ExpenseDetails, ExpenseKind } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { kilometresOf, needed, possibleDay, readable, within } from '../../shared/checks';
import { todayInBulgaria } from '../../shared/day';
import { partsOf } from '../../shared/decimal';
import { type Draft, DraftNote } from '../../shared/draft';
import { Problem } from '../../shared/problem';
import { isInHistory, KINDS } from './expenses-of-car';

const HIGHEST_PRICE = 100_000_000;
const LONGEST = { title: 100, workshop: 80, note: 1000 };

const centsOf = (text: string) => within(partsOf(text, 2), 0, HIGHEST_PRICE);
/** One line without what no key types: a copied text can bring a tab or a sign that the service refuses. */
const lineOf = (text: string) => text.replace(/\p{Cc}/gu, ' ').trim();
const linesOf = (text: string) => text.replace(/[^\P{Cc}\t\n\r]/gu, ' ').trim();

const atMost =
  (most: number): ValidatorFn =>
  ({ value }: AbstractControl<string>) =>
    value.trim().length > most ? { long: true } : null;
const written: ValidatorFn = ({ value }: AbstractControl<string>) => (lineOf(value) ? null : { missing: true });
const orEmpty =
  (rule: ValidatorFn): ValidatorFn =>
  (field: AbstractControl<string>) =>
    field.value.trim() ? rule(field) : null;

/** What a person says about an expense, new or known. The page around it sends it and says what became of it. */
@Component({
  selector: 'app-expense-form',
  imports: [
    DraftNote,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    Problem,
    ReactiveFormsModule,
  ],
  templateUrl: './expense-form.html',
  styleUrl: './expense-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseForm implements OnInit {
  private readonly build = inject(NonNullableFormBuilder);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  /** What the form is filled with, once: a later value does not overwrite what was typed. */
  readonly expense = input<Partial<Expense>>({});
  /** Keeps what is typed, only for a new expense: over a known one it could write what is old. */
  readonly draft = input<Draft>();
  readonly button = input.required<string>();
  readonly working = input(false);
  readonly problem = input<unknown>();
  /** Only what is right. */
  readonly send = output<ExpenseDetails>();
  /** The person discarded what was typed. */
  readonly discarded = output();

  protected readonly form = this.build.group({
    kind: this.build.control<ExpenseKind | ''>('', [needed]),
    title: ['', [written, atMost(LONGEST.title)]],
    workshop: ['', [atMost(LONGEST.workshop)]],
    kilometres: ['', [orEmpty(readable(kilometresOf))]],
    price: ['', [readable(centsOf)]],
    day: ['', [possibleDay(todayInBulgaria)]],
    note: ['', [atMost(LONGEST.note)]],
  });
  protected readonly kinds = KINDS;
  protected readonly today = todayInBulgaria;
  private readonly typed = toSignal(this.form.valueChanges);
  private readonly ofService = computed(() => {
    this.typed();
    return isInHistory(this.form.controls.kind.value);
  });
  /** Who did it and at how many kilometres is asked first where it matters. */
  protected readonly parts = computed(() =>
    this.ofService() ? (['service', 'price', 'note'] as const) : (['price', 'note', 'service'] as const),
  );
  /** In the order they are shown. */
  private readonly elements = viewChildren<unknown, ElementRef<HTMLElement>>('field', { read: ElementRef });

  ngOnInit(): void {
    const { kind = '', title = '', workshop, odometerKm, totalCents, spentOn = '', note } = this.expense();
    this.form.setValue({
      kind,
      title,
      workshop: workshop ?? '',
      kilometres: typeof odometerKm === 'number' ? String(odometerKm) : '',
      price: totalCents === undefined ? '' : this.language.moneyToType(totalCents),
      day: spentOn,
      note: note ?? '',
    });
    this.draft()?.open(this.form);
  }

  protected titleError(): string {
    const { titleMissing, titleTooLong } = this.t().expenseForm;
    return this.form.controls.title.hasError('long') ? titleTooLong : titleMissing;
  }

  protected dayError(): string {
    const { dayMissing, dayTooLate, yearWrong } = this.t().fillForm;
    const { day } = this.form.controls;
    if (day.hasError('late')) return dayTooLate;
    return day.hasError('year') ? yearWrong : dayMissing;
  }

  protected empty(): void {
    this.discarded.emit();
    this.elements()[0]?.nativeElement.focus(); // the button that had the focus is gone
  }

  protected submit(): void {
    if (this.working()) return;
    const { kind, title, workshop, kilometres, price, day, note } = this.form.getRawValue();
    const [totalCents, odometerKm] = [centsOf(price), kilometresOf(kilometres)];
    if (this.form.invalid || !kind || totalCents === undefined) {
      this.form.markAllAsTouched();
      this.goToWrong();
      return;
    }
    const [who, more] = [lineOf(workshop), linesOf(note)];
    this.send.emit({
      kind,
      spentOn: day,
      totalCents,
      title: lineOf(title),
      ...(odometerKm !== undefined && { odometerKm }),
      ...(who && { workshop: who }),
      ...(more && { note: more }),
    });
  }

  /** By the name of the field, because their order changes with the kind. */
  private goToWrong(): void {
    this.elements()
      .find(({ nativeElement }) => this.form.get(nativeElement.getAttribute('formControlName') ?? '')?.invalid)
      ?.nativeElement.focus();
  }
}
