import { ChangeDetectionStrategy, Component, computed, DOCUMENT, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { answer, Api, type Deadline } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { todayInBulgaria } from '../../shared/day';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';

const PAGE = 20;
/** What ends in so many days, or has ended, stands out. */
const SOON = 30;

/** The start page: what ends next over all cars of the person, and which kinds of paper each car does not have. */
@Component({
  selector: 'app-deadlines-page',
  imports: [Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './deadlines-page.html',
  styleUrl: './deadlines-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A phone keeps the page open over night
  host: { '(document:visibilitychange)': 'askOnNewDay()' },
})
export default class DeadlinesPage {
  private readonly api = inject(Api);
  private readonly document = inject(DOCUMENT);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  /** The service counts the days left, by the calendar in Bulgaria; so its answer is good for one day there. */
  private askedOn = '';
  protected readonly deadlines = resource({
    loader: ({ abortSignal }) => {
      this.askedOn = todayInBulgaria();
      return answer(this.api.garage.GET('/garage/v1/deadlines', { signal: abortSignal }));
    },
  });
  private readonly papers = computed(() => (this.deadlines.hasValue() ? this.deadlines.value().papers : []));
  private readonly cars = computed(() => (this.deadlines.hasValue() ? this.deadlines.value().cars : []));
  protected readonly hasCars = computed(() => this.cars().length > 0);

  /** Of papers there can be some without any deadline, such as a tax whose parts are all paid. */
  protected readonly hasPapers = computed(() =>
    this.cars().some(({ missing }) => missing.length < Object.keys(this.t().paperKinds).length),
  );

  /** The one large number: the first deadline of the answer is the soonest, or passed first. */
  protected readonly first = computed(() => {
    const [paper] = this.papers();
    if (!paper) return undefined;
    const { number, payment, ...end } = this.t().deadlines;
    const { daysLeft, kind, reason } = paper;
    const when = daysLeft === 0 ? 'lastDay' : daysLeft > 0 ? 'until' : 'since';
    return {
      urgent: daysLeft <= SOON,
      number: number(daysLeft),
      words: reason === 'PAYMENT' ? payment[when][kind === 'TAX' ? 'TAX' : 'INSURANCE'] : end[when][kind],
      where: `${paper.carName} · ${this.language.day(paper.dueOn)}`,
    };
  });

  private readonly papersLimit = signal(PAGE);
  protected readonly morePapers = computed(() => this.papers().length > this.papersLimit());
  protected readonly shownPapers = computed(() =>
    this.papers()
      .slice(0, this.papersLimit())
      .map((paper) => ({
        // A paper can be there more than once
        key: `${paper.paperId} ${paper.reason} ${paper.dueOn}`,
        paperId: paper.paperId,
        carId: paper.carId,
        name: this.t().deadlines.of(this.t().paperKinds[paper.kind], paper.carName),
        urgent: paper.daysLeft <= SOON,
        payment: paper.reason === 'PAYMENT' ? this.t().deadlines.payment.due : '',
        ends: this.wordsFor(paper),
        day: this.language.day(paper.dueOn),
      })),
  );
  protected readonly countOfPapers = computed(() => new Set(this.shownPapers().map(({ paperId }) => paperId)).size);

  private readonly carsLimit = signal(PAGE);
  protected readonly moreCars = computed(() => this.cars().length > this.carsLimit());
  protected readonly shownCars = computed(() =>
    this.cars()
      .slice(0, this.carsLimit())
      .map(({ carId, name, missing }) => ({
        carId,
        name,
        missing: missing.length ? this.t().deadlines.notAdded(missing.map((kind) => this.t().paperKinds[kind])) : '',
      })),
  );

  protected showMorePapers(): void {
    this.papersLimit.update((limit) => limit + PAGE);
  }

  protected showMoreCars(): void {
    this.carsLimit.update((limit) => limit + PAGE);
  }

  /** What is shown stays until the new answer is there. */
  protected askOnNewDay(): void {
    if (this.document.visibilityState === 'visible' && this.askedOn !== todayInBulgaria()) this.deadlines.reload();
  }

  private wordsFor({ daysLeft, reason }: Deadline): string {
    const { ended, soon, later, payment } = this.t().deadlines;
    if (daysLeft < 0) return reason === 'PAYMENT' ? payment.overdue(-daysLeft) : ended(-daysLeft);
    return daysLeft <= SOON ? soon(daysLeft) : later(daysLeft);
  }
}
