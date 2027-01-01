import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, type Costs } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { todayInBulgaria } from '../../shared/day';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { readCar } from '../../shared/read-car';
import { doesNotExist } from '../../shared/unknown-car';
import { costsOf, daysOf, ENTRIES, TIMES, timeOf, wordFor, yearsBelow } from './costs-of-car';

/** Up to here every month has room for its letter. */
const A_YEAR = 12;

/** What a car costs in a chosen time. Every amount is one of the service; here they are only written and drawn. */
@Component({
  selector: 'app-costs-page',
  imports: [Loading, Problem, RouterLink],
  templateUrl: './costs-page.html',
  styleUrl: './costs-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CostsPage {
  private readonly api = inject(Api);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  // From the address
  readonly carId = input.required<string>();
  readonly time = input<string>();

  protected readonly chosen = computed(() => timeOf(this.time()));
  protected readonly times = TIMES.map((time) => ({ time, query: wordFor(time) }));
  private readonly question = computed(() => ({ carId: this.carId(), ...daysOf(this.chosen(), todayInBulgaria()) }));

  // The car by itself: it stays when only the time changes
  protected readonly car = resource({
    params: () => this.carId(),
    loader: ({ params, abortSignal }) => readCar(this.api, params, abortSignal),
  });
  protected readonly costs = resource({
    params: () => this.question(),
    loader: ({ params: { carId, from, to }, abortSignal }) => costsOf(this.api, carId, { from, to }, abortSignal),
  });
  /** One problem is enough: when both failed, it is mostly for the same reason. */
  protected readonly failed = computed(() => this.car.error() ?? this.costs.error());
  protected readonly missing = computed(() => doesNotExist(this.failed()));
  private readonly archived = computed(() => this.car.hasValue() && !!this.car.value().archivedAt);

  protected readonly empty = computed(() => {
    const { costs: texts } = this.t();
    if (this.archived()) return texts.emptyArchived;
    return this.chosen() === 'everything' ? texts.emptyEverything : texts.empty;
  });
  protected readonly shown = computed(() => {
    if (!this.costs.hasValue()) return undefined;
    const costs = this.costs.value();
    return costs.totalCents > 0 ? this.written(costs) : undefined;
  });

  protected again(): void {
    if (this.car.error()) this.car.reload();
    if (this.costs.error()) this.costs.reload();
  }

  private written(costs: Costs) {
    const { costs: texts } = this.t();
    const { centsPer100Km, kilometres } = costs;
    return {
      sum: this.language.moneyInParts(costs.totalCents),
      within: this.within(),
      perKilometre:
        centsPer100Km === undefined || kilometres === undefined
          ? undefined
          : {
              price: texts.perKilometre(this.language.money(centsPer100Km / 100)),
              over: texts.over(this.language.kilometres(kilometres)),
            },
      noKilometres: this.archived() ? texts.noKilometresArchived : texts.noKilometres,
      kinds: costs.byKind.map(({ kind, totalCents }) => ({
        kind,
        name: this.kindName(kind),
        link: ['/cars', this.carId(), ...ENTRIES[kind].path],
        query: ENTRIES[kind].query,
        amount: this.language.money(totalCents),
      })),
      ...this.months(costs.byMonth),
    };
  }

  private within(): string {
    const { within } = this.t().costs;
    const time = this.chosen();
    return time === 'months' || time === 'everything' ? within[time] : within.year(this.question().to.slice(0, 4));
  }

  private kindName(kind: Costs['byKind'][number]['kind']): string {
    const { costs, expenseKinds, paperKinds } = this.t();
    return { ...expenseKinds, ...paperKinds, FUEL: costs.fuel }[kind];
  }

  private months(byMonth: Costs['byMonth']) {
    // Fifty years are asked for, and most cars are younger: the time before the first costs is left out
    const begins = this.chosen() === 'everything' ? byMonth.findIndex(({ totalCents }) => totalCents > 0) : 0;
    const months = byMonth.slice(Math.max(begins, 0));
    const name = (month: string) => this.language.month(`${month}-01`);
    // Of two equal ones the newest
    const most = months.reduce((largest, one) => (one.totalCents >= largest.totalCents ? one : largest));
    const many = months.length > A_YEAR;
    return {
      most: this.t().costs.most(this.language.money(most.totalCents), name(most.month)),
      many,
      bars: months.map(({ month, totalCents }) => ({
        month,
        height: (totalCents / most.totalCents) * 100,
        letter: many ? '' : this.language.monthLetter(`${month}-01`),
      })),
      years: many
        ? yearsBelow(months.map(({ month }) => month)).map(({ at, year }) => ({
            year,
            at: `${(at / months.length) * 100}%`,
          }))
        : [],
      months: months
        .map(({ month, totalCents }) => ({ month, name: name(month), amount: this.language.money(totalCents) }))
        .reverse(),
    };
  }
}
