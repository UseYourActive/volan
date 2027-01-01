import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { type FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { Language } from '../../core/texts/language';
import { DayField } from './fields';
import type { Part } from './proposing-form';

export interface PartRow {
  name: Part;
  day: FormControl<string>;
  paid: FormControl<boolean>;
  label: string;
  paidLabel: string;
  notBefore: string;
  notAfter: string;
}

/** Until when each part is paid, and whether it is. */
@Component({
  selector: 'app-parts-field',
  imports: [DayField, MatCheckboxModule, ReactiveFormsModule],
  template: `
    @for (part of parts(); track part.name) {
      <div>
        <app-day-field
          [field]="part.name"
          [control]="part.day"
          [label]="part.label"
          [missing]="t().paperForm.dayMissing"
          [notBefore]="part.notBefore"
          [notAfter]="part.notAfter"
          (input)="typed.emit(part.name)"
        />
        <mat-checkbox [formControl]="part.paid" (change)="ticked.emit()">{{ part.paidLabel }}</mat-checkbox>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
    }

    div {
      display: grid;
      align-items: start;
      gap: 0 var(--space-2);
    }

    @media (width >= 600px) {
      div {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartsField {
  protected readonly t = inject(Language).texts;
  readonly parts = input.required<readonly PartRow[]>();
  /** The person typed the day of this part. */
  readonly typed = output<Part>();
  /** The person said of a part whether it is paid. */
  readonly ticked = output();
}
