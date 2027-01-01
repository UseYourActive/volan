import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  type OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { PaperProposal, ProposalQuestion, VignetteSort } from '../../core/api/api';
import { needed } from '../../shared/checks';
import { isPossibleBeginning } from '../../shared/day';
import { ChoiceField, DayField, NoteField, PriceField } from './fields';
import { centsOf, FIRST_DAY, LAST_DAY, NOTE, PRICE, textOf } from './paper-checks';
import { PaperFrame } from './paper-frame';
import { SORTS } from './papers-of-car';
import { ProposingForm } from './proposing-form';

/** A vignette: its sort and its beginning say when it ends and what it costs. */
@Component({
  selector: 'app-vignette-form',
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
  templateUrl: './vignette-form.html',
  styleUrl: './kind-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VignetteForm extends ProposingForm implements OnInit {
  protected readonly form = this.build.group({
    sort: this.build.control<VignetteSort | ''>(''),
    validFrom: ['', FIRST_DAY],
    startsAt: '',
    validUntil: ['', LAST_DAY],
    price: ['', PRICE],
    note: ['', NOTE],
    firstIsOwn: false,
    lastIsOwn: false,
    priceIsOwn: false,
    answered: '',
  });
  protected readonly filled = ['validUntil', 'price'] as const;
  protected readonly sorts = computed(() => SORTS.map((value) => ({ value, text: this.t().vignetteSorts[value] })));
  protected readonly sort = signal<VignetteSort | ''>('');
  /** A vignette from before there were sorts can stay without one. */
  protected needsSort = true;
  /** The day that was asked for, and the one on which its weekend begins, when they differ. */
  protected readonly weekend = signal<{ from: string; to: string } | undefined>(undefined);
  private moved = false;
  private readonly firstDay = viewChild.required<unknown, ElementRef<HTMLElement>>('firstDay', { read: ElementRef });

  ngOnInit(): void {
    const { vignette, validFrom = '', validUntil = '', priceCents, note } = this.paper();
    const { controls } = this.form;
    const { validFrom: first, validUntil: last } = controls;
    this.needsSort = !!this.draft() || !!vignette;
    if (this.needsSort) controls.sort.addValidators(needed);
    this.form.patchValue({
      sort: vignette?.sort ?? '',
      validFrom,
      startsAt: vignette?.startsAt ?? '',
      validUntil,
      price: this.priceToType(priceCents),
      note: note ?? '',
    });
    first.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe(() => last.updateValueAndValidity());
    this.start();
    this.sort.set(controls.sort.value); // also what a draft brought back
    controls.sort.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe((chosen) => this.sort.set(chosen));
  }

  protected question(): ProposalQuestion | undefined {
    const { sort, validFrom: from, startsAt } = this.form.getRawValue();
    if (!sort || !isPossibleBeginning(from)) return undefined;
    return { kind: 'VIGNETTE', from, sort, ...(sort === 'DAY' && startsAt && { startsAt }) };
  }

  protected override follow(): void {
    const { sort, validFrom } = this.form.controls;
    const weekend = this.weekend();
    if (weekend && sort.value !== 'WEEKEND') {
      this.weekend.set(undefined);
      // The other sorts begin on the day the person had before. This change leads here again
      if (validFrom.value === weekend.to) return validFrom.setValue(weekend.from);
    }
    super.follow();
  }

  /** A weekend may also get another first day. */
  protected override waits(): boolean {
    const { firstIsOwn, sort } = this.form.controls;
    return super.waits() || (sort.value === 'WEEKEND' && !firstIsOwn.value);
  }

  protected override fill(question: ProposalQuestion, proposal: PaperProposal | undefined): void {
    super.fill(question, proposal);
    const to = proposal?.validFrom ?? question.from;
    this.weekend.set(to === question.from ? undefined : { from: question.from, to });
    // While somebody types a day, the field passes through others
    if (!this.firstDay().nativeElement.contains(document.activeElement)) this.moveFirstDay();
  }

  protected firstDayTyped(): void {
    if (this.moved) this.form.controls.firstIsOwn.setValue(true);
  }

  /** A weekend begins on its Friday, until the person has typed something else after that. */
  protected moveFirstDay(): void {
    const weekend = this.weekend();
    const question = this.question();
    const { firstIsOwn, validFrom } = this.form.controls;
    if (!weekend || !question || firstIsOwn.value || validFrom.value !== weekend.from) return;
    this.moved = true;
    this.begin(question, weekend.to);
  }

  protected override empty(): void {
    this.moved = false;
    super.empty();
  }

  protected readonly readyToSend = async (): Promise<boolean> => {
    const ready = await this.ready();
    this.moveFirstDay(); // Enter sends the form while the field still has the focus
    return ready;
  };

  protected give(): void {
    const { price, note } = this.form.controls;
    const { sort, validFrom, startsAt, validUntil } = this.form.getRawValue();
    this.send.emit({
      kind: 'VIGNETTE',
      validFrom,
      validUntil,
      ...(textOf(price) && { priceCents: centsOf(textOf(price)) }),
      ...(textOf(note) && { note: textOf(note) }),
      ...(sort && { vignette: { sort, ...(sort === 'DAY' && startsAt && { startsAt }) } }),
    });
  }
}
