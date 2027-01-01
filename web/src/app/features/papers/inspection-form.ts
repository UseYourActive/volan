import { ChangeDetectionStrategy, Component, computed, inject, type OnInit, resource, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, type ValidatorFn } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { merge } from 'rxjs';
import { Api, type InspectionResult, type ProposalQuestion } from '../../core/api/api';
import { kilometresOf, lineOf, needed, orEmpty, readable } from '../../shared/checks';
import { isPossibleBeginning } from '../../shared/day';
import { readCar } from '../../shared/read-car';
import { ChoiceField, DayField, NoteField, PriceField } from './fields';
import { centsOf, FIRST_DAY, LAST_DAY, NOTE, PRICE, textOf } from './paper-checks';
import { PaperFrame } from './paper-frame';
import { RESULTS } from './papers-of-car';
import { ProposingForm } from './proposing-form';

const LONGEST_STATION = 80;
const shortEnough: ValidatorFn = ({ value }) =>
  lineOf(value as string).length > LONGEST_STATION ? { long: true } : null;
/** A failed inspection ends on its own day, so there its last day is not asked for. */
const unlessFailed =
  (rule: ValidatorFn): ValidatorFn =>
  (field) =>
    field.parent?.get('result')?.value === 'FAILED' ? null : rule(field);

/** An inspection: its result and its day say when the next one is due. */
@Component({
  selector: 'app-inspection-form',
  imports: [
    ChoiceField,
    DayField,
    MatFormFieldModule,
    MatInputModule,
    NoteField,
    PaperFrame,
    PriceField,
    ReactiveFormsModule,
  ],
  templateUrl: './inspection-form.html',
  styleUrl: './kind-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InspectionForm extends ProposingForm implements OnInit {
  private readonly garage = inject(Api);
  protected readonly form = this.build.group({
    result: this.build.control<InspectionResult | ''>(''),
    validFrom: ['', FIRST_DAY],
    kilometres: ['', [orEmpty(readable(kilometresOf))]],
    validUntil: ['', LAST_DAY.map(unlessFailed)],
    station: ['', [shortEnough]],
    price: ['', PRICE],
    note: ['', NOTE],
    lastIsOwn: false,
    answered: '',
  });
  protected readonly filled = ['validUntil'] as const;
  protected readonly results = computed(() =>
    RESULTS.map((value) => ({ value, text: this.t().inspectionResults[value] })),
  );
  protected readonly result = signal<InspectionResult | ''>('');
  /** An inspection from before there were results can stay without one. */
  protected needsResult = true;

  /** Only for a sentence about its year: when it cannot be read, the sentence is not there. */
  private readonly car = resource({
    params: () => this.carId(),
    loader: ({ params, abortSignal }) => readCar(this.garage, params, abortSignal),
  });
  protected readonly nextHint = computed(() => {
    const { nextHintNewCar, nextHint, nextHintWithoutYear } = this.t().paperForm;
    if (this.result() === 'NOT_YET_INSPECTED') return nextHintNewCar;
    return this.car.hasValue() && !this.car.value().year ? `${nextHint} ${nextHintWithoutYear}` : nextHint;
  });

  ngOnInit(): void {
    const { inspection, validFrom = '', validUntil = '', priceCents, note } = this.paper();
    const { controls } = this.form;
    const { validFrom: first, validUntil: last } = controls;
    this.needsResult = !!this.draft() || !!inspection;
    if (this.needsResult) controls.result.addValidators(needed);
    this.form.patchValue({
      result: inspection?.result ?? '',
      validFrom,
      kilometres: typeof inspection?.odometerKm === 'number' ? String(inspection.odometerKm) : '',
      // The day of a failed one is no proposal for another result
      validUntil: inspection?.result === 'FAILED' ? '' : validUntil,
      station: inspection?.station ?? '',
      price: this.priceToType(priceCents),
      note: note ?? '',
    });
    merge(first.valueChanges, controls.result.valueChanges)
      .pipe(takeUntilDestroyed(this.leaving))
      .subscribe(() => last.updateValueAndValidity());
    this.start();
    this.result.set(controls.result.value); // also what a draft brought back
    controls.result.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe((chosen) => this.result.set(chosen));
  }

  protected question(): ProposalQuestion | undefined {
    const { result, validFrom: from } = this.form.getRawValue();
    if (!result || result === 'FAILED' || !isPossibleBeginning(from)) return undefined;
    return { kind: 'INSPECTION', from, result };
  }

  protected give(): void {
    const { price, note } = this.form.controls;
    const { result, validFrom, kilometres, validUntil, station } = this.form.getRawValue();
    const odometerKm = kilometresOf(kilometres);
    this.send.emit({
      kind: 'INSPECTION',
      validFrom,
      validUntil: result === 'FAILED' ? validFrom : validUntil,
      ...(textOf(price) && { priceCents: centsOf(textOf(price)) }),
      ...(textOf(note) && { note: textOf(note) }),
      ...(result && {
        inspection: {
          result,
          ...(odometerKm !== undefined && { odometerKm }),
          ...(lineOf(station) && { station: lineOf(station) }),
        },
      }),
    });
  }
}
