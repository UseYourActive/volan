import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Paper } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { daysFrom, nextMonths, yearAfter } from '../../shared/day';
import { endsSoon, isSettled } from './papers-of-car';

/** Where the line itself is, in px from the top: above it is room for one name of each kind. */
const LINE = 112;
/** From one name to the next below it: every paper has a height of its own, so no name can lie on another. */
const STEP = 24;
/** From here on a name stands at the left of its mark, or it would leave the page. */
const MIDDLE = 50;
/** In per cent: a month nearer to the left end would touch "Today". */
const AFTER_TODAY = 12;

/**
 * Twelve months from today, with a mark where each paper ends. Whatever ends later is only in the rows below, which also
 * say everything this drawing shows; so a screen reader does not read it.
 */
@Component({
  selector: 'app-year-line',
  template: `
    <svg aria-hidden="true" width="100%" height="144">
      <line class="fine" x1="0%" x2="100%" [attr.y1]="line" [attr.y2]="line" />
      <line class="now" x1="0%" x2="0%" [attr.y1]="line - 8" [attr.y2]="line + 6" />
      <text class="now" x="0%" [attr.y]="line + 24">{{ t().papers.line.today }}</text>
      @for (month of months(); track month.day) {
        <line class="fine" [attr.x1]="month.x" [attr.x2]="month.x" [attr.y1]="line - 4" [attr.y2]="line + 4" />
        @if (month.name) {
          <text class="month" [class.wide]="month.wide" [attr.x]="month.x" [attr.y]="line + 24">{{ month.name }}</text>
        }
      }
      @for (mark of marks(); track mark.paperId) {
        <line
          class="stem"
          [class.soon]="mark.soon"
          [attr.x1]="mark.x"
          [attr.x2]="mark.x"
          [attr.y1]="mark.y - 10"
          [attr.y2]="line"
        />
        <circle class="mark" [class.soon]="mark.soon" [attr.cx]="mark.x" [attr.cy]="line" r="4" />
      }
      <!-- Behind all marks, so that no line goes through a name -->
      @for (mark of marks(); track mark.paperId) {
        <text
          class="name"
          [class.before]="mark.before"
          [attr.x]="mark.x"
          [attr.y]="mark.y"
          [attr.dx]="mark.before ? -8 : 8"
        >
          {{ mark.name }}
          <tspan class="day" dx="6">{{ mark.day }}</tspan>
        </text>
      }
    </svg>
  `,
  styles: `
    /* As high with one name as with four, so that nothing below it moves */
    svg {
      display: block;
      overflow: visible;
    }

    text {
      font: var(--mat-sys-body-small);
      fill: var(--mat-sys-on-surface);
    }

    .fine {
      stroke: var(--mat-sys-outline-variant);
    }

    line.now {
      stroke: var(--mat-sys-on-surface);
      stroke-width: 2;
    }

    .month {
      fill: var(--mat-sys-on-surface-variant);
      text-anchor: middle;
    }

    .stem {
      stroke: var(--mat-sys-outline);
    }

    .mark {
      fill: var(--mat-sys-on-surface);
    }

    .stem.soon {
      stroke: var(--mat-sys-primary);
    }

    .mark.soon {
      fill: var(--mat-sys-primary);
    }

    .name {
      paint-order: stroke;
      stroke: var(--mat-sys-surface);
      stroke-width: 6;
    }

    .before {
      text-anchor: end;
    }

    .day {
      fill: var(--mat-sys-on-surface-variant);
    }

    @media (width < 840px) {
      .wide {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class YearLine {
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly line = LINE;

  /** The current ones. */
  readonly papers = input.required<readonly Paper[]>();
  /** The day it is for the person. */
  readonly now = input.required<string>();

  private readonly end = computed(() => yearAfter(this.now()));
  protected readonly months = computed(() =>
    nextMonths(this.now()).map((day, i) => {
      const at = this.placeOf(day);
      return {
        day,
        x: `${at}%`,
        name: at < AFTER_TODAY ? '' : this.language.shortMonth(day),
        // On a phone there is room for every second one
        wide: i < 3 || i % 2 === 0,
      };
    }),
  );
  protected readonly marks = computed(() => {
    const { names, ended } = this.t().papers.line;
    const shown = this.papers()
      .filter(({ validUntil }) => validUntil <= this.end())
      .map((paper) => ({ ...paper, at: this.placeOf(paper.validUntil) }))
      .sort((a, b) => a.validUntil.localeCompare(b.validUntil));
    // What ends first has the highest name, so its mark goes down beside the other names; at the right it is the other way round
    const inOrder = [...shown.filter(({ at }) => at < MIDDLE), ...shown.filter(({ at }) => at >= MIDDLE).reverse()];
    return inOrder.map((paper, i) => {
      const days = daysFrom(this.now(), paper.validUntil);
      return {
        paperId: paper.paperId,
        x: `${paper.at}%`,
        y: LINE - 14 - STEP * (inOrder.length - 1 - i),
        before: paper.at >= MIDDLE,
        soon: endsSoon(days) && !isSettled(paper),
        name: names[paper.kind],
        day:
          days < 0
            ? ended(`${this.language.shortDay(paper.validUntil)} ${paper.validUntil.slice(0, 4)}`)
            : this.language.shortDay(paper.validUntil),
      };
    });
  });

  /** In per cent from today; what has ended stands at the left end. */
  private placeOf(day: string): number {
    const part = daysFrom(this.now(), day) / daysFrom(this.now(), this.end());
    return Math.round(Math.max(0, part) * 10_000) / 100;
  }
}
