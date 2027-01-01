import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import type { Reminder } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Problem } from '../../shared/problem';
import { firstDayAfter } from '../papers/papers-of-car';
import { Reminders } from './reminders';
import { wordsFor } from './words';

/** One open reminder: a paper that ends is renewed, a part is marked as paid, and both can be marked as seen. */
@Component({
  selector: 'app-reminder-entry',
  imports: [MatButtonModule, Problem, RouterLink],
  template: `
    <div class="row">
      <div class="words urgent">
        <p>{{ name() }}</p>
        @if (isPart()) {
          <p>{{ t().deadlines.payment.due }}</p>
        }
        <p>{{ ends() }}</p>
        <p>{{ day() }}</p>
      </div>
      <div class="buttons">
        @if (isPart()) {
          <button
            matButton="outlined"
            type="button"
            [attr.aria-label]="t().reminders.button(t().papers.paid, whole())"
            [disabled]="working()"
            disabledInteractive
            (click)="markPaid()"
          >
            {{ t().papers.paid }}
          </button>
        } @else {
          <a
            matButton="outlined"
            [attr.aria-label]="t().reminders.button(renew(), reminder().carName)"
            [routerLink]="['/cars', reminder().carId, 'papers', 'new']"
            [queryParams]="next()"
            >{{ renew() }}</a
          >
        }
        <button
          matButton
          type="button"
          [attr.aria-label]="t().reminders.button(t().reminders.seen, whole())"
          [disabled]="working()"
          disabledInteractive
          (click)="markSeen()"
        >
          {{ t().reminders.seen }}
        </button>
      </div>
    </div>
    @if (problem()) {
      <app-problem [error]="problem()" />
    }
  `,
  styles: `
    .row {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    p {
      margin: 0;
    }

    /* The name of a car can be one word of 60 letters */
    .words {
      min-width: 0;
      overflow-wrap: anywhere;
    }

    /* The accent beside the words: as a text it is too pale in this size */
    .urgent {
      padding-inline-start: var(--space-1);
      border-inline-start: var(--line-of-urgent);
    }

    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1);
    }

    /* The buttons are beside their reminder when there is room, and below it on a phone */
    @media (width >= 600px) {
      .row {
        flex-direction: row;
        align-items: start;
        justify-content: space-between;
        gap: var(--space-3);
      }

      .buttons {
        flex: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReminderEntry {
  private readonly reminders = inject(Reminders);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  readonly reminder = input.required<Reminder>();
  /** It is dealt with and goes away; the sentence says what was done. */
  readonly done = output<string>();
  /** A part was paid, so what ends next is different too. */
  readonly paid = output();

  protected readonly working = signal(false);
  protected readonly problem = signal<unknown>(undefined);
  protected readonly isPart = computed(() => this.reminder().reason === 'PAYMENT');
  protected readonly name = computed(() => {
    const { kind, carName } = this.reminder();
    return this.t().deadlines.of(this.t().paperKinds[kind], carName);
  });
  protected readonly ends = computed(() => wordsFor(this.t(), this.reminder()));
  protected readonly day = computed(() => this.language.day(this.reminder().dueOn));
  /** With the day, because one paper can have several parts. */
  protected readonly whole = computed(() => `${this.name()}, ${this.day()}`);
  protected readonly renew = computed(() => this.t().papers.renew[this.reminder().kind]);
  /** A reminder does not know the sort of a vignette; the person chooses it in the form. */
  protected readonly next = computed(() => ({ kind: this.reminder().kind, from: firstDayAfter(this.reminder()) }));

  protected markSeen(): Promise<void> {
    return this.say(async () => {
      await this.reminders.markSeen(this.reminder());
      this.done.emit(this.t().reminders.isSeen(this.whole()));
    });
  }

  protected markPaid(): Promise<void> {
    return this.say(async () => {
      await this.reminders.markPaid(this.reminder());
      this.done.emit(this.t().reminders.isPaid(this.whole()));
      this.paid.emit();
    });
  }

  private async say(what: () => Promise<void>): Promise<void> {
    if (this.working()) return;
    this.working.set(true);
    this.problem.set(undefined);
    try {
      await what();
    } catch (error) {
      this.problem.set(error);
    } finally {
      this.working.set(false);
    }
  }
}
