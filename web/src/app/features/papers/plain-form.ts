import { ChangeDetectionStrategy, Component, type OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { hasPossibleYear, yearFrom } from '../../shared/day';
import { DayField, NoteField, PriceField } from './fields';
import { KindForm } from './kind-form';
import { centsOf, FIRST_DAY, LAST_DAY, NOTE, PRICE, textOf } from './paper-checks';
import { PaperFrame } from './paper-frame';

/** An insurance or a tax: its days, its price and a note. */
@Component({
  selector: 'app-plain-form',
  imports: [DayField, NoteField, PaperFrame, PriceField, ReactiveFormsModule],
  templateUrl: './plain-form.html',
  styleUrl: './kind-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlainForm extends KindForm implements OnInit {
  protected readonly form = this.build.group({
    validFrom: ['', FIRST_DAY],
    validUntil: ['', LAST_DAY],
    price: ['', PRICE],
    note: ['', NOTE],
  });
  /** The last day follows the first one, until the person says something else. Never for a known paper. */
  protected follows = false;

  ngOnInit(): void {
    const { validFrom = '', validUntil = '', priceCents, note } = this.paper();
    this.form.setValue({ validFrom, validUntil, price: this.priceToType(priceCents), note: note ?? '' });
    const draft = this.draft();
    draft?.open(this.form);
    this.follows = !!draft && !draft.told();
    this.form.controls.validFrom.valueChanges
      .pipe(takeUntilDestroyed(this.leaving))
      .subscribe((first) => this.firstDayChanged(first));
  }

  protected empty(): void {
    this.follows = true;
    this.discarded.emit();
  }

  protected give(): void {
    const { validFrom, validUntil, price, note } = this.form.controls;
    // What the form has no field for stays as it is: the service forgets what is not sent
    const { kind, insurance, tax } = this.paper();
    this.send.emit({
      kind,
      validFrom: validFrom.value,
      validUntil: validUntil.value,
      ...(textOf(price) && { priceCents: centsOf(textOf(price)) }),
      ...(textOf(note) && { note: textOf(note) }),
      ...(insurance && { insurance }),
      ...(tax && { tax }),
    });
  }

  private firstDayChanged(first: string): void {
    const { validUntil } = this.form.controls;
    const proposed = hasPossibleYear(first) ? yearFrom(first) : '';
    if (this.follows && hasPossibleYear(proposed)) validUntil.setValue(proposed);
    else validUntil.updateValueAndValidity(); // whether it is too early depends on the first day
  }
}
