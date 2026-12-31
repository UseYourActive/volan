import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { Language } from '../../core/texts/language';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { carInAddress, doesNotExist } from './car-in-address';

/** Everything known about one car. */
@Component({
  selector: 'app-car-page',
  imports: [Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './car-page.html',
  styleUrl: './car-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CarPage {
  protected readonly t = inject(Language).texts;

  /** From the address. */
  readonly carId = input.required<string>();

  protected readonly car = carInAddress(this.carId);
  protected readonly missing = computed(() => doesNotExist(this.car.error()));
  /** What nobody filled in is left out together with its label. */
  protected readonly facts = computed(() => {
    if (!this.car.hasValue()) return [];
    const { plate, make, model, year, fuel } = this.car.value();
    const { carForm, fuels } = this.t();
    return [
      { label: carForm.plate, value: plate, whole: true },
      { label: carForm.make, value: make },
      { label: carForm.model, value: model },
      // As text: a year is no amount, so it never becomes "2,015"
      { label: carForm.year, value: year && String(year) },
      { label: carForm.fuel, value: fuel && fuels[fuel] },
    ].filter((fact) => fact.value);
  });
  /** The car was changed a moment ago; forgotten when the address names another one. */
  protected readonly saved = linkedSignal<string, boolean>({ source: this.carId, computation: () => false });

  constructor() {
    // It comes with the way here and not with the address or the history, so a reload does not say it again
    const { saved } = (inject(Router).currentNavigation()?.extras.info ?? {}) as { saved?: boolean };
    if (saved) afterNextRender(() => this.saved.set(true));
  }
}
