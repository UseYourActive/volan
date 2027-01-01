import {
  booleanAttribute,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  inject,
  input,
  type OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Language } from '../../core/texts/language';

/** The fields that the forms of several kinds of papers have. Each has a `name`, by which the frame finds the wrong one. */
const IMPORTS = [MatFormFieldModule, MatInputModule, ReactiveFormsModule];
const STYLES = `
  :host {
    display: grid;
  }
`;

/** A day of a paper. */
@Component({
  selector: 'app-day-field',
  imports: IMPORTS,
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ label() }}</mat-label>
      <!-- The limits keep the browser from taking a year with six digits -->
      <input
        matInput
        required
        type="date"
        min="1900-01-01"
        max="9999-12-31"
        [name]="field()"
        [formControl]="control()"
      />
      @if (hint(); as hint) {
        <mat-hint>{{ hint }}</mat-hint>
      }
      <mat-error>
        @if (control().hasError('year')) {
          {{ t().paperForm.yearWrong }}
        } @else if (control().hasError('early')) {
          {{ t().paperForm.lastTooEarly(language.day(notBefore())) }}
        } @else if (control().hasError('late')) {
          {{ t().paperForm.dayTooLate(language.day(notAfter())) }}
        } @else {
          {{ missing() }}
        }
      </mat-error>
    </mat-form-field>
  `,
  styles: STYLES,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DayField {
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;
  readonly control = input.required<FormControl<string>>();
  /** The name of the control in its form. */
  readonly field = input.required<string>();
  readonly label = input.required<string>();
  readonly missing = input.required<string>();
  readonly hint = input<string>();
  /** The earliest day it can be, such as the first day of the paper for its last one. */
  readonly notBefore = input('');
  /** The latest day it can be, when there is one. */
  readonly notAfter = input('');
}

@Component({
  selector: 'app-price-field',
  imports: IMPORTS,
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ t().optional(label() ?? t().paperForm.price) }}</mat-label>
      <input matInput name="price" autocomplete="off" inputmode="decimal" [formControl]="control()" />
      <mat-hint>{{ t().paperForm.priceHint }}</mat-hint>
      <mat-error>{{ t().paperForm.priceWrong }}</mat-error>
    </mat-form-field>
  `,
  styles: STYLES,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriceField {
  protected readonly t = inject(Language).texts;
  /** Instead of "Price in euro". */
  readonly label = input<string>();
  readonly control = input.required<FormControl<string>>();
}

@Component({
  selector: 'app-note-field',
  imports: IMPORTS,
  template: `
    <!-- design D7.5 exception: a note may have several lines, so Enter makes a new one and does not send the form -->
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ t().optional(t().paperForm.note) }}</mat-label>
      <textarea matInput rows="2" name="note" autocomplete="off" [formControl]="control()"></textarea>
      <mat-hint>{{ hint() ?? t().paperForm.noteHint }}</mat-hint>
      <mat-error>{{ t().paperForm.noteTooLong }}</mat-error>
    </mat-form-field>
  `,
  styles: STYLES,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoteField {
  protected readonly t = inject(Language).texts;
  readonly control = input.required<FormControl<string>>();
  readonly hint = input<string>();
}

/** A few choices that are all visible, as buttons of which one is chosen. For the keyboard they are one group of radio buttons. */
@Component({
  selector: 'app-choice-field',
  imports: [ReactiveFormsModule],
  template: `
    <fieldset [attr.aria-describedby]="wrong() ? field() + '-wrong' : null">
      <legend>{{ label() }}</legend>
      <div class="choices" [class.three]="choices().length === 3 && !short()" [class.two]="choices().length === 2">
        @for (choice of choices(); track choice.value) {
          <label>
            <input
              type="radio"
              [name]="field()"
              [attr.name]="field()"
              [value]="choice.value"
              [attr.value]="choice.value"
              [formControl]="control()"
            />
            {{ choice.text }}
          </label>
        }
      </div>
      @if (wrong()) {
        <p [id]="field() + '-wrong'" role="alert">{{ missing() }}</p>
      }
    </fieldset>
  `,
  styleUrl: './choice-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChoiceField implements OnInit {
  private readonly changes = inject(ChangeDetectorRef);
  private readonly leaving = inject(DestroyRef);
  readonly control = input.required<FormControl<string>>();
  /** The name of the control in its form. */
  readonly field = input.required<string>();
  readonly label = input.required<string>();
  readonly missing = input.required<string>();
  readonly choices = input.required<readonly { value: string; text: string }[]>();
  /** Three short choices fit beside each other on a phone. */
  readonly short = input(false, { transform: booleanAttribute });

  ngOnInit(): void {
    this.control()
      .events.pipe(takeUntilDestroyed(this.leaving))
      .subscribe(() => this.changes.markForCheck());
  }

  protected wrong(): boolean {
    return this.control().invalid && this.control().touched;
  }
}
