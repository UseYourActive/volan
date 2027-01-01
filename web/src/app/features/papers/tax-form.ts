import { ChangeDetectionStrategy, Component, computed, type OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, type ValidatorFn } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { PaperProposal, ProposalQuestion } from '../../core/api/api';
import { hasPossibleYear, isPossibleBeginning } from '../../shared/day';
import { ChoiceField, NoteField, PriceField } from './fields';
import { centsOf, NOTE, PRICE, textOf } from './paper-checks';
import { PaperFrame } from './paper-frame';
import { PartsField } from './parts-field';
import { OWN_PARTS, partControls, PartsForm } from './parts-form';
import { type Filled, PARTS } from './proposing-form';

const IN_PARTS = ['1', '2'] as const;
/** The first day of this year, or nothing when it is no year that the service takes. */
const beginningOf = (year: string) => (/^(19|[2-9]\d)\d{2}$/.test(year.trim()) ? `${year.trim()}-01-01` : '');

/** A tax: its year and how it is paid say until when. It begins on 1 January and ends on the last day to pay. */
@Component({
  selector: 'app-tax-form',
  imports: [
    ChoiceField,
    MatFormFieldModule,
    MatInputModule,
    NoteField,
    PaperFrame,
    PartsField,
    PriceField,
    ReactiveFormsModule,
  ],
  templateUrl: './tax-form.html',
  styleUrl: './kind-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaxForm extends PartsForm implements OnInit {
  /** One from before there were years can stay without one, until its parts are chosen. */
  protected needsYear = true;
  /** As the form was opened. */
  private known = { year: '', last: '' };
  private readonly possibleYear: ValidatorFn = (field) => {
    if (textOf(field)) return beginningOf(textOf(field)) ? null : { year: true };
    return this.needsYear || field.parent?.get('parts')?.value ? { missing: true } : null;
  };
  /** Its days make the last one, so without a proposal it needs them. */
  private readonly enoughForTheEnd: ValidatorFn = ({ parent, value }) => {
    if (value || !parent) return null;
    const [first, last] = ['validFrom', 'validUntil'].map((name) => parent.get(name)?.value as string);
    return this.needsParts || !last || !first || last < first ? { missing: true } : null;
  };
  protected readonly form = this.build.group({
    year: ['', this.possibleYear],
    price: ['', PRICE],
    parts: ['', this.enoughForTheEnd],
    validFrom: '', // follows the year
    validUntil: '', // only the service says it
    ...partControls(this.build, false),
    note: ['', NOTE],
    discountUntil: '',
    discountPercent: '',
    answered: '',
  });
  protected readonly filled = ['validUntil', ...PARTS, 'discountUntil', 'discountPercent'] as const;
  protected readonly behind = [...PARTS, 'note'];
  protected readonly opening = ['note', ...OWN_PARTS];
  protected readonly choices = computed(() => {
    const { atOnce, inTwoParts } = this.t().paperForm;
    return IN_PARTS.map((value) => ({ value, text: value === '1' ? atOnce : inTwoParts }));
  });
  protected readonly discount = computed(() => {
    const { validFrom, parts, discountUntil = '', discountPercent = '' } = this.values() ?? {};
    return validFrom && parts === '1' && discountUntil
      ? this.t().paperForm.discount(discountPercent, this.language.day(discountUntil))
      : '';
  });

  ngOnInit(): void {
    const { tax, validFrom = '', validUntil = '', priceCents, note } = this.paper();
    const { year, validFrom: first } = this.form.controls;
    const stored = tax ? String(tax.year) : '';
    const firstOf = (typed: string) => (typed.trim() === stored && validFrom) || beginningOf(typed);
    this.needsYear = !!tax;
    this.known = { year: stored, last: validUntil };
    this.form.patchValue({
      year: stored,
      price: this.priceToType(priceCents),
      validFrom: firstOf(stored),
      validUntil,
      note: note ?? '',
      ...this.partsOf(tax?.payments, IN_PARTS),
    });
    year.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe((typed) => {
      if (first.value !== firstOf(typed)) first.setValue(firstOf(typed));
    });
    this.start();
  }

  protected question(): ProposalQuestion | undefined {
    const { year, parts } = this.form.getRawValue();
    const from = beginningOf(year);
    if (!isPossibleBeginning(from)) return undefined;
    return { kind: 'TAX', from, ...(parts && { parts: Number(parts) }) };
  }

  protected override follow(): void {
    super.follow();
    if (!this.question()) this.lastDayIs(this.hasKnownYear() ? this.known.last : '');
  }

  /** The last day is no field, so nobody would see a stored one that comes back although another is proposed. */
  protected override fill(question: ProposalQuestion, proposal: PaperProposal | undefined): void {
    super.fill(question, proposal);
    if (!this.hasKnownYear() || (proposal && question.parts)) this.lastDayIs(proposal?.validUntil ?? '');
    else if (!question.parts) this.lastDayIs(this.known.last);
  }

  private hasKnownYear(): boolean {
    return this.form.controls.year.value.trim() === this.known.year;
  }

  /** Every change leads to `follow` again. */
  private lastDayIs(day: string): void {
    const { validUntil } = this.form.controls;
    if (validUntil.value !== day) validUntil.setValue(day);
  }

  /** At once it was proposed until the last day with the discount, and after that day until a later one. */
  protected override wasProposed(name: Filled, stored: string, { discountUntil, payments }: PaperProposal): boolean {
    return name === 'part1' && payments?.length === 1 && !discountUntil && stored < (payments[0] ?? '');
  }

  /** The last day is no field, so one that an older day of a part has made has to be corrected here. */
  protected override compared(proposal: PaperProposal, question: ProposalQuestion): void {
    if (!question.parts) return;
    const { validUntil, discountUntil, discountPercent } = this.valuesOf(proposal, question);
    this.form.patchValue({ validUntil, discountUntil, discountPercent });
  }

  protected give(): void {
    const { price, note } = this.form.controls;
    const { year, validFrom, validUntil } = this.form.getRawValue();
    const { payments = [] } = this.payments();
    // A typed day can be later than the one of the law, for a car that was bought late in the year
    const days = [validUntil, ...payments.map(({ dueOn }) => dueOn)].filter(hasPossibleYear);
    const last = days.sort((a, b) => a.localeCompare(b)).at(-1) ?? validFrom;
    this.send.emit({
      kind: 'TAX',
      validFrom,
      validUntil: last,
      ...(textOf(price) && { priceCents: centsOf(textOf(price)) }),
      ...(textOf(note) && { note: textOf(note) }),
      ...(year.trim() && { tax: { year: Number(year), ...(payments.length && { payments }) } }),
    });
  }
}
