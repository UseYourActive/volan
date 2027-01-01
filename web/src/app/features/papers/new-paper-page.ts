import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  input,
  linkedSignal,
  runInInjectionContext,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { answer, Api, type PaperDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { isDay, today } from '../../shared/day';
import { Draft } from '../../shared/draft';
import type { Beginning } from './kind-form';
import { PaperForm } from './paper-form';
import { isKind, isSort, KINDS } from './papers-of-car';

interface Form {
  carId: string;
  paper: Beginning;
  draft: Draft;
}

/**
 * A new paper of a car, or the next one of a kind: then the address says on which day it can begin, and the sort of the
 * old vignette. Without a kind the person chooses one.
 */
@Component({
  selector: 'app-new-paper-page',
  imports: [PaperForm, RouterLink],
  templateUrl: './new-paper-page.html',
  styleUrl: './new-paper-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NewPaperPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly leaving = inject(DestroyRef);
  protected readonly t = inject(Language).texts;
  protected readonly kinds = KINDS;

  // From the address. Anything can stand there, so what is wrong is ignored
  readonly carId = input.required<string>();
  readonly kind = input<string>();
  readonly from = input<string>();
  readonly sort = input<string>();

  protected readonly renews = computed(() => isDay(this.from()));
  protected readonly form = computed<Form | undefined>(() => {
    const [carId, kind, paper] = [this.carId(), this.kind(), this.beginning()];
    if (!paper) return undefined;
    // Not as a field: the car and the kind are known only now
    const draft = untracked(() => runInInjectionContext(this.injector, () => new Draft(`paper ${carId} ${kind}`)));
    return { carId, paper, draft };
  });
  protected readonly working = linkedSignal<Form | undefined, boolean>({
    source: this.form,
    computation: () => false,
  });
  protected readonly problem = linkedSignal<Form | undefined, unknown>({
    source: this.form,
    computation: () => undefined,
  });

  protected async add(body: PaperDetails, form: Form): Promise<void> {
    const { carId, draft } = form;
    const key = draft.keyFor(body);
    // Whoever went somewhere else meanwhile is not fetched back
    const stillHere = () => !this.leaving.destroyed && form === this.form();
    this.working.set(true);
    this.problem.set(undefined);
    try {
      await answer(
        this.api.garage.POST('/garage/v1/cars/{carId}/papers', {
          params: { path: { carId }, header: { 'Idempotency-Key': key } },
          body,
        }),
      );
      draft.forget();
      if (stillHere())
        await this.router.navigate(['/cars', carId], { replaceUrl: true, info: { paper: 'paperAdded' } });
    } catch (error) {
      if (stillHere()) this.problem.set(error);
    } finally {
      if (stillHere()) this.working.set(false);
    }
  }

  /** What is known before the person says anything. Of an inspection that is only the day, and it is done today. */
  private beginning(): Beginning | undefined {
    const [kind, from, sort, now] = [this.kind(), this.from(), this.sort(), today()];
    if (!isKind(kind)) return undefined;
    if (kind === 'INSPECTION') return { kind, validFrom: now };
    // Also for a year that has passed: nobody is freed from its tax by that
    if (kind === 'TAX') return { kind, tax: { year: Number((isDay(from) ? from : now).slice(0, 4)) } };
    const validFrom = isDay(from) && from > now ? from : now;
    if (kind === 'VIGNETTE') return { kind, validFrom, ...(isSort(sort) && { vignette: { sort } }) };
    return { kind, validFrom };
  }
}
