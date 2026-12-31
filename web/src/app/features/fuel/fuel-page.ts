import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  resource,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { Api, type FillPage } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { readCar } from '../../shared/read-car';
import { doesNotExist } from '../../shared/unknown-car';
import { fillsOf, hasConsumption, UNITS, whyWithout } from './fills-of-car';

const PAGE = 20;

/** The fills of a car, newest first, with what it used. Those of an archived car can only be read. */
@Component({
  selector: 'app-fuel-page',
  imports: [Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './fuel-page.html',
  styleUrl: './fuel-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class FuelPage {
  private readonly api = inject(Api);
  private readonly language = inject(Language);
  private readonly leaving = new AbortController();
  protected readonly t = this.language.texts;

  /** From the address. */
  readonly carId = input.required<string>();

  /** The car and its newest fills, both or none: a list without its car would not know whether it can be changed. */
  protected readonly first = resource({
    params: () => this.carId(),
    loader: async ({ params, abortSignal }) => {
      const [car, page] = await Promise.all([
        readCar(this.api, params, abortSignal),
        fillsOf(this.api, params, { size: PAGE }, abortSignal),
      ]);
      return { car, page };
    },
  });
  protected readonly car = computed(() => (this.first.hasValue() ? this.first.value().car : undefined));
  protected readonly missing = computed(() => doesNotExist(this.first.error()));
  // These belong to this list and are forgotten when another one comes
  private readonly loaded = linkedSignal<FillPage | undefined>(() =>
    this.first.hasValue() ? this.first.value().page : undefined,
  );
  protected readonly loadingMore = linkedSignal({ source: this.carId, computation: () => false });
  protected readonly problem = linkedSignal<string, unknown>({ source: this.carId, computation: () => undefined });
  /** What was done with a fill a moment ago. */
  protected readonly done = linkedSignal<string, 'added' | 'changed' | 'deleted' | undefined>({
    source: this.carId,
    computation: () => undefined,
  });

  protected readonly hasMore = computed(() => !!this.loaded()?.nextAfter);
  protected readonly rows = computed(() => {
    const fills = this.loaded()?.fills ?? [];
    const { fuel: texts, fuels, fuelUnits } = this.t();
    return fills.map((fill, at) => {
      const unit = fuelUnits[UNITS[fill.fuel]];
      const kilometres = this.language.kilometres(fill.odometerKm);
      const amount = unit.amount(this.language.amount(fill.amountMilli));
      const price = this.language.money(fill.totalCents);
      return {
        fillId: fill.fillId,
        day: this.language.day(fill.filledOn),
        // The usual fuel of the car is not repeated in every line
        fuel: fill.fuel === this.car()?.fuel ? '' : fuels[fill.fuel],
        kilometres,
        amount,
        price,
        together: [kilometres, amount, price].join(' · '),
        measured: hasConsumption(fill),
        consumption: hasConsumption(fill)
          ? unit.consumption(this.language.consumption(fill.consumptionPer100Km))
          : texts.without[whyWithout(fills, at, !this.hasMore())],
      };
    });
  });

  constructor() {
    // It comes with the way here and not with the address or the history, so a reload does not say it again
    const { fill } = (inject(Router).currentNavigation()?.extras.info ?? {}) as {
      fill?: 'added' | 'changed' | 'deleted';
    };
    if (fill) afterNextRender(() => this.done.set(fill));
    inject(DestroyRef).onDestroy(() => this.leaving.abort());
  }

  protected async showMore(): Promise<void> {
    const [carId, before] = [this.carId(), this.loaded()];
    if (this.loadingMore() || !before?.nextAfter) return;
    // Whoever went to another car meanwhile does not see these fills there
    const stillHere = () => !this.leaving.signal.aborted && carId === this.carId();
    this.loadingMore.set(true);
    this.problem.set(undefined);
    try {
      const next = await fillsOf(this.api, carId, { size: PAGE, after: before.nextAfter }, this.leaving.signal);
      if (stillHere()) this.loaded.set({ ...next, fills: [...before.fills, ...next.fills] });
    } catch (error) {
      if (stillHere()) this.problem.set(error);
    } finally {
      if (stillHere()) this.loadingMore.set(false);
    }
  }
}
