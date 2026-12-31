import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';

/** Something is on its way. The text says what, for those who do not see the bar move. */
@Component({
  selector: 'app-loading',
  imports: [MatProgressBarModule],
  template: `
    <mat-progress-bar mode="indeterminate" [attr.aria-label]="text()" />
    <p role="status">{{ text() }}</p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Loading {
  readonly text = input.required<string>();
}
