import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  type OnInit,
  output,
  viewChild,
  viewChildren,
} from '@angular/core';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, type ValidatorFn } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import type { Car, CarDetails, Fuel } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { type Draft, DraftNote } from '../../shared/draft';
import { Problem } from '../../shared/problem';
import { SteadyPress } from '../../shared/steady-press';
import type { CarFields } from './car-fields';
import { MakeAndModel } from './make-and-model';

const LONGEST_NAME = 60;
const LONGEST_PLATE = 12;
const FIRST_YEAR = 1900;
/** In UTC like the service, so both change at the same moment. */
const lastYear = () => new Date().getUTCFullYear() + 1;

/** Spaces at the ends do not count, because they are not sent. */
const textOf = (field: AbstractControl) => (field.value as string).trim();
const needed: ValidatorFn = (field) => (textOf(field) ? null : { missing: true });
const atMost =
  (length: number): ValidatorFn =>
  (field) =>
    textOf(field).length > length ? { long: true } : null;
const possibleYear: ValidatorFn = (field) => {
  const text = textOf(field);
  if (!text) return null;
  return /^\d{4}$/.test(text) && Number(text) >= FIRST_YEAR && Number(text) <= lastYear() ? null : { year: true };
};

/** What a person says about a car, new or known. The page around it sends it and says what became of it. */
@Component({
  selector: 'app-car-form',
  imports: [
    DraftNote,
    MakeAndModel,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    Problem,
    ReactiveFormsModule,
    SteadyPress,
  ],
  // Inside an empty field a long name covers the list of the fuels, and on a small phone it is cut off
  providers: [{ provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { floatLabel: 'always' } }],
  templateUrl: './car-form.html',
  styleUrl: './car-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarForm implements OnInit {
  private readonly build = inject(NonNullableFormBuilder);
  protected readonly t = inject(Language).texts;

  /** What the form is filled with, once: a later value does not overwrite what was typed. */
  readonly car = input<Car>();
  /** Keeps what is typed, only for a new car: over a known one it could write what is old. */
  readonly draft = input<Draft>();
  readonly button = input.required<string>();
  readonly working = input(false);
  readonly problem = input<unknown>();
  /** Only what is right, without the fields that are empty. */
  readonly send = output<CarDetails>();
  /** The person discarded what was typed. */
  readonly discarded = output();

  protected readonly form: CarFields = this.build.group({
    name: ['', [needed, atMost(LONGEST_NAME)]],
    plate: ['', [atMost(LONGEST_PLATE)]],
    make: '',
    makeKey: '',
    model: '',
    modelKey: '',
    year: ['', [possibleYear]],
    fuel: this.build.control<Fuel | null>(null),
  });
  protected readonly fuels: Fuel[] = ['PETROL', 'DIESEL', 'LPG', 'CNG', 'ELECTRIC'];
  protected readonly years = { first: FIRST_YEAR, last: lastYear };
  private readonly makeAndModel = viewChild.required(MakeAndModel);
  /** Name, number plate and year: make and model are between the last two. */
  private readonly fields = viewChildren<ElementRef<HTMLInputElement>>('field');

  ngOnInit(): void {
    this.draft()?.open(this.form);
    const car = this.car();
    if (!car) return;
    const { name, plate = '', make = '', makeKey = '', model = '', modelKey = '', year, fuel = null } = car;
    this.form.setValue({ name, plate, make, makeKey, model, modelKey, year: year ? String(year) : '', fuel });
  }

  protected empty(): void {
    this.discarded.emit();
    this.fields()[0]?.nativeElement.focus(); // the button that had the focus is gone
  }

  protected check(): void {
    if (this.working()) return;
    const makeAndModel = this.makeAndModel();
    makeAndModel.settle();
    const { name, plate, make, makeKey, model, modelKey, year, fuel } = this.form.controls;
    const [nameField, plateField, yearField] = this.fields().map((field) => field.nativeElement);
    const places = [
      { wrong: name.invalid, field: nameField },
      { wrong: plate.invalid, field: plateField },
      { wrong: !!makeAndModel.wrong(), field: makeAndModel.wrong() },
      { wrong: year.invalid, field: yearField },
    ];
    const first = places.find(({ wrong }) => wrong);
    if (first) {
      this.form.markAllAsTouched();
      first.field?.focus();
      return;
    }
    this.send.emit({
      name: textOf(name),
      ...(textOf(plate) && { plate: textOf(plate) }),
      ...(makeKey.value ? { makeKey: makeKey.value } : textOf(make) && { make: textOf(make) }),
      ...(modelKey.value ? { modelKey: modelKey.value } : textOf(model) && { model: textOf(model) }),
      ...(textOf(year) && { year: Number(textOf(year)) }),
      ...(fuel.value && { fuel: fuel.value }),
    });
  }
}
