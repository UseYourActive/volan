import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  input,
  type OnInit,
  resource,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { answer, Api, type Fill, type FillDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { today } from '../../shared/day';
import { Draft } from '../../shared/draft';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { readCar } from '../../shared/read-car';
import { doesNotExist } from '../../shared/unknown-car';
import { FillForm } from './fill-form';
import { fillsOf } from './fills-of-car';

/** Notes a fill at the pump: what is known already is filled in. */
@Component({
  selector: 'app-new-fill-page',
  imports: [FillForm, Loading, Problem, RouterLink],
  templateUrl: './new-fill-page.html',
  styleUrl: './fill-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NewFillPage implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly leaving = inject(DestroyRef);
  protected readonly t = inject(Language).texts;

  /** From the address. */
  readonly carId = input.required<string>();

  protected readonly known = resource({
    params: () => this.carId(),
    loader: async ({ params, abortSignal }) => {
      const [car, { fills }] = await Promise.all([
        readCar(this.api, params, abortSignal),
        fillsOf(this.api, params, { size: 1 }, abortSignal),
      ]);
      const last = fills[0];
      const proposed: Partial<Fill> = { filledOn: today(), fuel: last?.fuel ?? car.fuel ?? undefined, full: true };
      return { car, last, proposed };
    },
  });
  protected readonly missing = computed(() => doesNotExist(this.known.error()));
  protected readonly working = signal(false);
  protected readonly problem = signal<unknown>(undefined);
  protected draft!: Draft;

  ngOnInit(): void {
    // Not as a field: the number of the car is known only now
    this.draft = runInInjectionContext(this.injector, () => new Draft(`fuel ${this.carId()}`));
  }

  protected async add(body: FillDetails): Promise<void> {
    const carId = this.carId();
    const key = this.draft.keyFor(body);
    this.working.set(true);
    this.problem.set(undefined);
    try {
      await answer(
        this.api.garage.POST('/garage/v1/cars/{carId}/fills', {
          params: { path: { carId }, header: { 'Idempotency-Key': key } },
          body,
        }),
      );
      this.draft.forget();
      // Whoever went somewhere else meanwhile is not fetched back
      if (this.leaving.destroyed) return;
      await this.router.navigate(['/cars', carId, 'fuel'], { replaceUrl: true, info: { fill: 'added' } });
    } catch (error) {
      this.problem.set(error);
    } finally {
      this.working.set(false);
    }
  }
}
