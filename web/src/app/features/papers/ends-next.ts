import { ChangeDetectionStrategy, Component, computed, inject, input, type ResourceRef, signal } from '@angular/core';
import type { Paper } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { CarOutline } from '../../shared/car-outline';
import { daysFrom, today } from '../../shared/day';
import { Loading } from '../../shared/loading';
import { endsSoon, isSettled, valueOf } from './papers-of-car';
import { YearLine } from './year-line';

/** The first thing on the page of a car: in how many days its next paper ends, and the next twelve months. */
@Component({
  selector: 'app-ends-next',
  imports: [CarOutline, Loading, YearLine],
  template: `
    <div class="first">
      <div class="next">
        @if (next(); as next) {
          <p class="large" [class.soon]="next.soon">{{ next.number }}</p>
          <p class="words">{{ next.words }}</p>
          @if (next.soon && !next.ended) {
            <p>{{ t().papers.next.soon }}</p>
          }
        } @else if (papers().error()) {
          <p class="words">{{ t().papers.next.unknown }}</p>
        } @else if (papers().isLoading()) {
          <!-- Only to be seen: a screen reader hears it from the papers below, and once is enough -->
          <app-loading aria-hidden="true" [text]="t().papers.next.loading" />
        } @else {
          <p class="words">{{ t().papers.next[all().length || archived() ? 'nothing' : 'noPapers'] }}</p>
        }
      </div>
      <app-car-outline />
    </div>
    @if (papers().isLoading()) {
      <div class="line"></div>
    } @else if (current().length) {
      <app-year-line class="line" [papers]="current()" [now]="now()" />
    }
  `,
  styles: `
    .first {
      display: flex;
      flex-direction: column-reverse;
      gap: var(--space-3);
      margin-bottom: var(--space-3);
    }

    /* As high as with a number, so that what stands below does not move when the papers arrive */
    .next {
      min-height: calc(3 * var(--space-4));
    }

    p {
      margin: 0;
    }

    .large {
      font: var(--mat-sys-display-large);

      &.soon {
        color: var(--mat-sys-primary);
      }
    }

    .words {
      max-width: var(--reading);
      margin-block: var(--space-1);
      font: var(--mat-sys-title-large);
      color: var(--mat-sys-on-surface-variant);
    }

    .line {
      display: block;
      min-height: calc(3 * var(--space-4) + var(--space-3));
      margin-bottom: var(--space-4);
    }

    @media (width >= 840px) {
      .first {
        flex-direction: row;
        align-items: end;
        justify-content: space-between;
      }

      .next {
        flex: 1;
        min-width: 0;
      }

      app-car-outline {
        flex: 0 0 50%;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A phone keeps the page open over night
  host: { '(document:visibilitychange)': 'now.set(today())' },
})
export class EndsNext {
  protected readonly t = inject(Language).texts;
  protected readonly today = today;
  protected readonly now = signal(today());

  /** Of the car, from `readPapers`. */
  readonly papers = input.required<ResourceRef<Paper[] | undefined>>();
  /** Then nobody is asked to add a paper. */
  readonly archived = input(false);

  protected readonly all = computed(() => valueOf(this.papers()) ?? []);
  protected readonly current = computed(() => this.all().filter((paper) => paper.current));
  protected readonly next = computed(() => {
    const [first] = this.current()
      .filter((paper) => !isSettled(paper))
      .sort((a, b) => a.validUntil.localeCompare(b.validUntil));
    if (!first) return undefined;
    const { number, until, lastDay, since } = this.t().deadlines;
    const days = daysFrom(this.now(), first.validUntil);
    const isNear = days === 0 || days === 1;
    return {
      ended: days < 0,
      soon: endsSoon(days),
      number: days === 1 ? this.t().papers.next.tomorrow : number(days),
      words: (isNear ? lastDay : days > 0 ? until : since)[first.kind],
    };
  });
}
