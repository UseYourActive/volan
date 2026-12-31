import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { answer, Api, type CarDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { CarForm } from './car-form';
import { carInAddress, doesNotExist } from './car-in-address';

@Component({
  selector: 'app-edit-car-page',
  imports: [CarForm, Loading, Problem, RouterLink],
  templateUrl: './edit-car-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class EditCarPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly leaving = inject(DestroyRef);
  protected readonly t = inject(Language).texts;

  /** From the address. */
  readonly carId = input.required<string>();

  protected readonly car = carInAddress(this.carId);
  protected readonly missing = computed(() => doesNotExist(this.car.error()));
  // Both belong to the form of this car and are forgotten with it
  protected readonly working = linkedSignal<string, boolean>({ source: this.carId, computation: () => false });
  protected readonly problem = linkedSignal<string, unknown>({ source: this.carId, computation: () => undefined });

  protected async save(body: CarDetails): Promise<void> {
    const carId = this.carId();
    // Whoever went somewhere else meanwhile is not fetched back
    const stillHere = () => !this.leaving.destroyed && carId === this.carId();
    this.working.set(true);
    this.problem.set(undefined);
    try {
      await answer(this.api.garage.PUT('/garage/v1/cars/{carId}', { params: { path: { carId } }, body }));
      if (stillHere()) await this.router.navigate(['/cars', carId], { replaceUrl: true, info: { saved: true } });
    } catch (error) {
      if (stillHere()) this.problem.set(error);
    } finally {
      if (stillHere()) this.working.set(false);
    }
  }
}
