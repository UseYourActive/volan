import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ApiProblem } from '../core/api/api';
import type { ProblemCode } from '../core/texts/en';
import { Language } from '../core/texts/language';

/** Says what did not work, in the words of the person. The number helps whoever is asked for help to find the logs. */
@Component({
  selector: 'app-problem',
  imports: [MatButtonModule],
  template: `
    <div role="alert">
      <p>{{ text() }}</p>
      @if (number()) {
        <p class="number">{{ t().number }}: {{ number() }}</p>
      }
      @if (canRepeat()) {
        <button matButton type="button" (click)="again.emit()">{{ t().again }}</button>
      }
    </div>
  `,
  styles: `
    div {
      margin: var(--space-2) 0;
      padding: var(--space-2);
      color: var(--mat-sys-on-error-container);
      background: var(--mat-sys-error-container);
      border-radius: var(--round);
    }

    p {
      margin: 0;
    }

    .number {
      font: var(--mat-sys-body-small);
      overflow-wrap: anywhere;
    }

    button {
      margin-top: var(--space-1);
      --mat-button-text-label-text-color: var(--mat-sys-on-error-container);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Problem {
  readonly error = input.required<unknown>();
  readonly canRepeat = input(false, { transform: booleanAttribute });
  readonly again = output();

  private readonly language = inject(Language);
  protected readonly t = computed(() => this.language.texts().problem);
  protected readonly text = computed(() => {
    const { codes } = this.t();
    const error = this.error();
    return error instanceof ApiProblem && Object.hasOwn(codes, error.code)
      ? codes[error.code as ProblemCode]
      : codes.UNKNOWN;
  });
  protected readonly number = computed(() => {
    const error = this.error();
    return error instanceof ApiProblem ? error.requestId : '';
  });
}
