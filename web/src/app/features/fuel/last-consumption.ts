import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { fillsOf, hasConsumption, UNITS } from './fills-of-car';

/** Among so many of the newest fills the last consumption is looked for. */
const NEWEST = 20;

/** On the page of a car: the way to its fills, and what it used last. */
@Component({
  selector: 'app-last-consumption',
  imports: [Loading, Problem, RouterLink],
  template: `
    <a [routerLink]="['/cars', carId(), 'fuel']">{{ t().fuel.title }}</a>
    @if (fills.isLoading()) {
      <app-loading [text]="t().fuel.lastLoading" />
    } @else if (fills.error()) {
      <app-problem [error]="fills.error()" canRepeat (again)="fills.reload()" />
    } @else {
      <p>{{ last() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: var(--reading);
      margin-bottom: var(--space-3);
    }

    a {
      display: inline-flex;
      align-items: center;
      min-height: var(--touch);
    }

    p {
      margin: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LastConsumption {
  private readonly api = inject(Api);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  readonly carId = input.required<string>();

  protected readonly fills = resource({
    params: () => this.carId(),
    loader: async ({ params, abortSignal }) => (await fillsOf(this.api, params, { size: NEWEST }, abortSignal)).fills,
  });
  protected readonly last = computed(() => {
    const { fuel, fuelUnits } = this.t();
    const fills = this.fills.hasValue() ? this.fills.value() : [];
    const last = fills.find(hasConsumption);
    if (!last) return fills.length ? fuel.noConsumption : fuel.noFills;
    const consumption = this.language.consumption(last.consumptionPer100Km);
    return fuel.last(fuelUnits[UNITS[last.fuel]].consumption(consumption), this.language.day(last.filledOn));
  });
}
