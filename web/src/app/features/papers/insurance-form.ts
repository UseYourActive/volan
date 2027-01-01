import { ChangeDetectionStrategy, Component, computed, inject, type OnInit, resource } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, type ValidatorFn } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { answer, Api, type ProposalQuestion } from '../../core/api/api';
import { lineOf, needed } from '../../shared/checks';
import { hasPossibleYear, isPossibleBeginning, today } from '../../shared/day';
import { ChoiceField, DayField, NoteField, PriceField } from './fields';
import { centsOf, FIRST_DAY, LAST_DAY, NOTE, PRICE, textOf } from './paper-checks';
import { PaperFrame } from './paper-frame';
import { PartsField } from './parts-field';
import { OWN_PARTS, partControls, PartsForm } from './parts-form';
import { PARTS } from './proposing-form';

const IN_PARTS = ['1', '2', '4'] as const;
const LONGEST_INSURER = 80;
const LONGEST_POLICY = 40;
const atMost =
  (longest: number): ValidatorFn =>
  ({ value }) =>
    lineOf(value as string).length > longest ? { long: true } : null;
/** One that begins later is usually not paid yet. */
const hasBegun = (first: string) => hasPossibleYear(first) && first <= today();

/** An insurance: its first day and the number of its parts say when it ends and until when each part is paid. */
@Component({
  selector: 'app-insurance-form',
  imports: [
    ChoiceField,
    DayField,
    MatAutocompleteModule,
    MatFormFieldModule,
    MatInputModule,
    NoteField,
    PaperFrame,
    PartsField,
    PriceField,
    ReactiveFormsModule,
  ],
  templateUrl: './insurance-form.html',
  styleUrl: './kind-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InsuranceForm extends PartsForm implements OnInit {
  private readonly garage = inject(Api);
  protected readonly form = this.build.group({
    insurer: ['', atMost(LONGEST_INSURER)],
    policyNumber: ['', atMost(LONGEST_POLICY)],
    validFrom: ['', FIRST_DAY],
    price: ['', PRICE],
    parts: '',
    validUntil: ['', LAST_DAY],
    ...partControls(this.build, true),
    note: ['', NOTE],
    lastIsOwn: false,
    answered: '',
  });
  protected readonly filled = ['validUntil', ...PARTS] as const;
  protected readonly behind = ['validUntil', ...PARTS, 'note'];
  protected readonly opening = ['note', 'lastIsOwn', ...OWN_PARTS];
  protected readonly choices = computed(() =>
    IN_PARTS.map((value) => ({ value, text: this.t().paperForm.inParts(Number(value)) })),
  );
  protected readonly ends = computed(() => {
    const last = this.values()?.validUntil ?? '';
    return hasPossibleYear(last) ? this.t().paperForm.endsOn(this.language.day(last)) : '';
  });

  /** They only help with typing: when they cannot be read, the field is there without them. */
  private readonly insurers = resource({
    loader: ({ abortSignal }) => answer(this.garage.garage.GET('/garage/v1/insurers', { signal: abortSignal })),
  });
  protected readonly known = computed(() => (this.insurers.hasValue() ? this.insurers.value().insurers : []));
  /** Those with the typed letters in them; a whole name is not offered again. */
  protected readonly offered = computed(() => {
    const typed = lineOf(this.values()?.insurer ?? '').toLocaleLowerCase('bg');
    const fits = typed ? this.known().filter((name) => name.toLocaleLowerCase('bg').includes(typed)) : [];
    return fits.length === 1 && fits[0]?.toLocaleLowerCase('bg') === typed ? [] : fits;
  });

  ngOnInit(): void {
    const { insurance, validFrom = '', validUntil = '', priceCents, note } = this.paper();
    const { controls } = this.form;
    const isNew = !!this.draft();
    this.form.patchValue({
      insurer: insurance?.insurer ?? '',
      policyNumber: insurance?.policyNumber ?? '',
      validFrom,
      price: this.priceToType(priceCents),
      validUntil,
      note: note ?? '',
      ...this.partsOf(insurance?.payments, IN_PARTS),
      ...(isNew && { paid1: hasBegun(validFrom) }),
    });
    if (this.needsParts) controls.parts.addValidators(needed);
    this.start();
    if (!isNew) return;
    controls.validFrom.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe((first) => {
      const paid = hasBegun(first);
      if (!controls.paidIsOwn.value && controls.paid1.value !== paid) controls.paid1.setValue(paid);
    });
  }

  protected question(): ProposalQuestion | undefined {
    const { validFrom: from, parts } = this.form.getRawValue();
    if (!isPossibleBeginning(from)) return undefined;
    return { kind: 'INSURANCE', from, ...(parts && { parts: Number(parts) }) };
  }

  protected give(): void {
    const { price, note } = this.form.controls;
    const { insurer, policyNumber, validFrom, validUntil } = this.form.getRawValue();
    const insurance = {
      ...(lineOf(insurer) && { insurer: lineOf(insurer) }),
      ...(lineOf(policyNumber) && { policyNumber: lineOf(policyNumber) }),
      ...this.payments(),
    };
    this.send.emit({
      kind: 'INSURANCE',
      validFrom,
      validUntil,
      ...(textOf(price) && { priceCents: centsOf(textOf(price)) }),
      ...(textOf(note) && { note: textOf(note) }),
      ...(Object.keys(insurance).length && { insurance }),
    });
  }
}
