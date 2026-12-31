import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  type OnInit,
  output,
  viewChildren,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, type ValidatorFn } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ApiProblem, type Fill, type FillDetails, type Fuel } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { hasPossibleYear, today } from '../../shared/day';
import { partsOf } from '../../shared/decimal';
import { type Draft, DraftNote } from '../../shared/draft';
import { Problem } from '../../shared/problem';
import { FUELS, UNITS } from './fills-of-car';

const MOST_KILOMETRES = 2_000_000;
const LARGEST_AMOUNT = 1_000_000;
const HIGHEST_PRICE = 10_000_000;

const kilometresOf = (text: string) => within(partsOf(text, 0), 0, MOST_KILOMETRES);
/** In thousandths of the unit. */
const amountOf = (text: string) => within(partsOf(text, 3), 1, LARGEST_AMOUNT);
const centsOf = (text: string) => within(partsOf(text, 2), 0, HIGHEST_PRICE);
const within = (value: number | undefined, least: number, most: number) =>
  value !== undefined && value >= least && value <= most ? value : undefined;

const readable =
  (read: (text: string) => number | undefined): ValidatorFn =>
  ({ value }: AbstractControl<string>) =>
    read(value) === undefined ? { wrong: true } : null;
const needed: ValidatorFn = ({ value }) => (value ? null : { missing: true });
const possibleDay: ValidatorFn = ({ value }: AbstractControl<string>) => {
  if (!value) return { missing: true };
  if (!hasPossibleYear(value)) return { year: true };
  return value > today() ? { late: true } : null;
};

/** What a person says about a fill, new or known. The page around it sends it and says what became of it. */
@Component({
  selector: 'app-fill-form',
  imports: [
    DraftNote,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    Problem,
    ReactiveFormsModule,
  ],
  templateUrl: './fill-form.html',
  styleUrl: './fill-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FillForm implements OnInit {
  private readonly build = inject(NonNullableFormBuilder);
  private readonly injector = inject(Injector);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  /** What the form is filled with, once: a later value does not overwrite what was typed. */
  readonly fill = input<Partial<Fill>>({});
  /** The kilometres noted last, only for a new fill. */
  readonly last = input<number>();
  /** Keeps what is typed, only for a new fill: over a known one it could write what is old. */
  readonly draft = input<Draft>();
  readonly button = input.required<string>();
  readonly working = input(false);
  readonly problem = input<unknown>();
  /** Only what is right. */
  readonly send = output<FillDetails>();
  /** The person discarded what was typed. */
  readonly discarded = output();

  protected readonly form = this.build.group({
    odometer: ['', [readable(kilometresOf)]],
    fuel: this.build.control<Fuel | ''>('', [needed]),
    amount: ['', [readable(amountOf)]],
    price: ['', [readable(centsOf)]],
    day: ['', [possibleDay]],
    full: [true],
    missedBefore: [false],
  });
  protected readonly fuels = FUELS;
  protected readonly today = today;
  private readonly typed = toSignal(this.form.valueChanges);
  protected readonly unit = computed(() => {
    this.typed();
    const fuel = this.form.controls.fuel.value;
    return fuel ? this.t().fuelUnits[UNITS[fuel]] : undefined;
  });
  protected readonly kilometresHint = computed(() => {
    const { kilometresHint, kilometresLast } = this.t().fillForm;
    const last = this.last();
    return last === undefined ? kilometresHint : kilometresLast(this.language.kilometres(last));
  });
  /** What one litre cost, to compare it with the pump. */
  protected readonly check = computed(() => {
    this.typed();
    const { amount, price } = this.form.controls;
    const [milli, cents] = [amountOf(amount.value), centsOf(price.value)];
    const unit = this.unit();
    if (!unit || milli === undefined || cents === undefined) return '';
    return unit.check(this.language.unitPrice((cents * 10) / milli));
  });
  /** The field that the service refused. */
  private readonly refused = computed(() => {
    const problem = this.problem();
    if (!(problem instanceof ApiProblem)) return undefined;
    const { odometer, fuel } = this.form.controls;
    if (problem.code === 'ODOMETER_DOES_NOT_FIT') return { field: odometer, error: { unfit: true } };
    if (problem.code === 'FUEL_MISSING') return { field: fuel, error: { missing: true } };
    return undefined;
  });
  /** What belongs to no field. */
  protected readonly general = computed(() => (this.refused() ? undefined : this.problem()));
  /** In the order they are shown. */
  private readonly elements = viewChildren<unknown, ElementRef<HTMLElement>>('field', { read: ElementRef });

  constructor() {
    effect(() => {
      const refused = this.refused();
      if (!refused) return;
      // Gone as soon as the field changes, because its own rules are asked again then
      refused.field.setErrors(refused.error);
      refused.field.markAsTouched();
      afterNextRender(() => this.goToWrong(), { injector: this.injector });
    });
  }

  ngOnInit(): void {
    const { odometerKm, fuel = '', amountMilli, totalCents, filledOn = '', full = true, missedBefore } = this.fill();
    this.form.setValue({
      odometer: odometerKm === undefined ? '' : String(odometerKm),
      fuel,
      amount: amountMilli === undefined ? '' : this.language.amountToType(amountMilli),
      price: totalCents === undefined ? '' : this.language.moneyToType(totalCents),
      day: filledOn,
      full,
      missedBefore: missedBefore ?? false,
    });
    this.draft()?.open(this.form);
  }

  protected kilometresError(): string {
    const { fillForm, problem } = this.t();
    return this.form.controls.odometer.hasError('unfit')
      ? problem.codes.ODOMETER_DOES_NOT_FIT
      : fillForm.kilometresWrong;
  }

  protected dayError(): string {
    const { dayMissing, dayTooLate, yearWrong } = this.t().fillForm;
    const { day } = this.form.controls;
    if (day.hasError('late')) return dayTooLate;
    return day.hasError('year') ? yearWrong : dayMissing;
  }

  /** Whether the kilometres fit depends on the day too, so a refusal of them is old when it changes. */
  protected dayTyped(): void {
    this.form.controls.odometer.updateValueAndValidity({ emitEvent: false });
  }

  protected empty(): void {
    this.discarded.emit();
    this.elements()[0]?.nativeElement.focus(); // the button that had the focus is gone
  }

  protected submit(): void {
    if (this.working()) return;
    // Asks the own rules again: what the service refused can fit now, when another fill was corrected
    for (const field of this.inOrder()) field.updateValueAndValidity({ emitEvent: false });
    const { odometer, fuel, amount, price, day, full, missedBefore } = this.form.getRawValue();
    const [odometerKm, amountMilli, totalCents] = [kilometresOf(odometer), amountOf(amount), centsOf(price)];
    if (
      this.form.invalid ||
      !fuel ||
      odometerKm === undefined ||
      amountMilli === undefined ||
      totalCents === undefined
    ) {
      this.form.markAllAsTouched();
      this.goToWrong();
      return;
    }
    this.send.emit({ filledOn: day, odometerKm, fuel, amountMilli, totalCents, full, missedBefore });
  }

  private inOrder(): AbstractControl[] {
    const { odometer, fuel, amount, price, day } = this.form.controls;
    return [odometer, fuel, amount, price, day];
  }

  private goToWrong(): void {
    this.elements()[this.inOrder().findIndex((field) => field.invalid)]?.nativeElement.focus();
  }
}
