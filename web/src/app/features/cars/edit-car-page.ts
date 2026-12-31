import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  type Signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { answer, Api, type CarDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { doesNotExist } from '../../shared/unknown-car';
import { CarForm } from './car-form';
import { bringBack, carInAddress, isArchived } from './car-in-address';

@Component({
  selector: 'app-edit-car-page',
  imports: [CarForm, Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './edit-car-page.html',
  styleUrl: './edit-car-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class EditCarPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly leaving = inject(DestroyRef);
  private readonly injector = inject(Injector);
  protected readonly t = inject(Language).texts;

  /** From the address. */
  readonly carId = input.required<string>();

  protected readonly car = carInAddress(this.carId);
  protected readonly missing = computed(() => doesNotExist(this.car.error()));
  /** Then the form is hidden and not removed: what was typed is still there after the car is brought back. */
  protected readonly archived = linkedSignal(() => this.car.hasValue() && !!this.car.value().archivedAt);
  // These belong to the form of this car and are forgotten with it
  protected readonly working = linkedSignal<string, boolean>({ source: this.carId, computation: () => false });
  protected readonly problem = linkedSignal<string, unknown>({ source: this.carId, computation: () => undefined });
  protected readonly restored = linkedSignal<string, boolean>({ source: this.carId, computation: () => false });
  private readonly offer = viewChild('offer', { read: ElementRef<HTMLElement> });
  private readonly message = viewChild('message', { read: ElementRef<HTMLElement> });

  protected async save(body: CarDetails): Promise<void> {
    const carId = this.carId();
    // Whoever went somewhere else meanwhile is not fetched back
    const stillHere = () => !this.leaving.destroyed && carId === this.carId();
    this.working.set(true);
    this.problem.set(undefined);
    this.restored.set(false);
    try {
      await answer(this.api.garage.PUT('/garage/v1/cars/{carId}', { params: { path: { carId } }, body }));
      if (stillHere()) await this.router.navigate(['/cars', carId], { replaceUrl: true, info: { saved: true } });
    } catch (error) {
      if (!stillHere()) return;
      this.problem.set(error);
      if (!isArchived(error)) return;
      this.archived.set(true);
      this.focus(this.offer);
    } finally {
      if (stillHere()) this.working.set(false);
    }
  }

  protected async bringBack(): Promise<void> {
    if (this.working()) return;
    const carId = this.carId();
    const stillHere = () => !this.leaving.destroyed && carId === this.carId();
    this.working.set(true);
    this.problem.set(undefined);
    try {
      await bringBack(this.api, carId);
      if (!stillHere()) return;
      this.archived.set(false);
      this.restored.set(true);
      this.focus(this.message);
    } catch (error) {
      if (stillHere()) this.problem.set(error);
    } finally {
      if (stillHere()) this.working.set(false);
    }
  }

  /** What had the focus is gone, and the keyboard would begin at the top again. */
  private focus(next: Signal<ElementRef<HTMLElement> | undefined>): void {
    afterNextRender(() => next()?.nativeElement.focus(), { injector: this.injector });
  }
}
