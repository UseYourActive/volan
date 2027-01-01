import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type { Paper } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Problem } from '../../shared/problem';
import { partsOf } from './papers-of-car';

/** Says of one part whether it is paid, and fails when the service refuses it. */
export type Mark = (paper: Paper, dueOn: string, paid: boolean) => Promise<void>;

/** The parts of an insurance or a tax that are not paid, each with "Paid", and those that were ticked here a moment ago. */
@Component({
  selector: 'app-paper-parts',
  imports: [MatButtonModule, Problem],
  template: `
    @for (part of shown(); track part.dueOn) {
      <div class="part">
        <span aria-live="polite">{{ part.text }}</span>
        @if (!archived()) {
          <button
            matButton="outlined"
            type="button"
            [attr.aria-label]="part.name"
            [disabled]="working()"
            disabledInteractive
            (click)="press(part.dueOn, !part.paid)"
          >
            {{ part.paid ? t().papers.takeBack : t().papers.paid }}
          </button>
        }
      </div>
    }
    <p role="status">{{ allPaid() }}</p>
    @if (late(); as late) {
      <p>{{ t().papers.mayEnd(language.day(late)) }}</p>
    }
    @if (problem()) {
      <app-problem [error]="problem()" />
    }
  `,
  styles: `
    p {
      margin: 0;
    }

    .part {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 var(--space-2);
    }

    /* Below its own day a button that does not fit beside it has no distance, so what follows needs one */
    .part + .part,
    .part ~ p:not(:empty) {
      margin-top: var(--space-1);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaperParts {
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;
  readonly paper = input.required<Paper>();
  /** The day it is for the person. */
  readonly now = input.required<string>();
  readonly archived = input(false);
  /** The days of the parts that were ticked since the page was opened: these can be taken back. */
  readonly ticked = input.required<readonly string[]>();
  readonly mark = input.required<Mark>();

  protected readonly working = signal(false);
  protected readonly problem = signal<unknown>(undefined);
  private readonly parts = computed(() => partsOf(this.paper()));
  protected readonly shown = computed(() => {
    const { papers } = this.t();
    return this.parts()
      .filter(({ dueOn, paid }) => !paid || this.ticked().includes(dueOn))
      .map(({ dueOn, paid }) => {
        const day = this.language.day(dueOn);
        const name = paid ? papers.takeBackPart(day) : papers.paidPart(day);
        return { dueOn, paid, name, text: paid ? papers.partPaid(day) : papers.partOpen(day) };
      });
  });
  protected readonly allPaid = computed(() => {
    const { length } = this.parts();
    return length && this.parts().every(({ paid }) => paid) ? this.t().papers.allPaid(length) : '';
  });
  /** The first day that has passed without its part, as long as there is an insurance that could be ended. */
  protected readonly late = computed(() => {
    const { kind, validUntil } = this.paper();
    if (kind !== 'INSURANCE' || validUntil < this.now()) return undefined;
    return this.parts().find(({ dueOn, paid }) => !paid && dueOn < this.now())?.dueOn;
  });

  protected async press(dueOn: string, paid: boolean): Promise<void> {
    if (this.working()) return;
    this.working.set(true);
    this.problem.set(undefined);
    try {
      await this.mark()(this.paper(), dueOn, paid);
    } catch (error) {
      this.problem.set(error);
    } finally {
      this.working.set(false);
    }
  }
}
