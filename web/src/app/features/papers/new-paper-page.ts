import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  input,
  type OnInit,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { answer, Api, type Paper, type PaperDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { isDay, today, yearFrom } from '../../shared/day';
import { Draft } from '../../shared/draft';
import { PaperForm } from './paper-form';
import { isKind } from './papers-of-car';

/** A new paper of a car, or the next one of a kind: then the address says on which day it begins. */
@Component({
  selector: 'app-new-paper-page',
  imports: [PaperForm, RouterLink],
  templateUrl: './new-paper-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NewPaperPage implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly leaving = inject(DestroyRef);
  protected readonly t = inject(Language).texts;

  // From the address. Anything can stand there, so what is wrong is ignored
  readonly carId = input.required<string>();
  readonly kind = input<string>();
  readonly from = input<string>();

  protected readonly renews = computed(() => isDay(this.from()));
  protected readonly proposed = computed<Partial<Paper>>(() => {
    const [kind, from] = [this.kind(), this.from()];
    const validFrom = isDay(from) ? from : today();
    const validUntil = yearFrom(validFrom);
    return { ...(isKind(kind) && { kind }), validFrom, ...(isDay(validUntil) && { validUntil }) };
  });
  protected readonly working = signal(false);
  protected readonly problem = signal<unknown>(undefined);
  protected draft!: Draft;

  ngOnInit(): void {
    // Not as a field: the number of the car is known only now
    this.draft = runInInjectionContext(this.injector, () => new Draft(`paper ${this.carId()}`));
  }

  protected async add(body: PaperDetails): Promise<void> {
    const carId = this.carId();
    const key = this.draft.keyFor(body);
    this.working.set(true);
    this.problem.set(undefined);
    try {
      await answer(
        this.api.garage.POST('/garage/v1/cars/{carId}/papers', {
          params: { path: { carId }, header: { 'Idempotency-Key': key } },
          body,
        }),
      );
      this.draft.forget();
      // Whoever went somewhere else meanwhile is not fetched back
      if (this.leaving.destroyed) return;
      await this.router.navigate(['/cars', carId], { replaceUrl: true, info: { paper: 'paperAdded' } });
    } catch (error) {
      this.problem.set(error);
    } finally {
      this.working.set(false);
    }
  }
}
