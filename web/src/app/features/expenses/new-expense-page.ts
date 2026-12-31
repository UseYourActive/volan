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
import { answer, Api, type Expense, type ExpenseDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { todayInBulgaria } from '../../shared/day';
import { Draft } from '../../shared/draft';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { readCar } from '../../shared/read-car';
import { doesNotExist } from '../../shared/unknown-car';
import { ExpenseForm } from './expense-form';
import { isInHistory, meansHistory, toShow } from './expenses-of-car';

/** Notes an expense, and leads back to a list where it is seen. */
@Component({
  selector: 'app-new-expense-page',
  imports: [ExpenseForm, Loading, Problem, RouterLink],
  templateUrl: './new-expense-page.html',
  styleUrl: './expense-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NewExpensePage implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly leaving = inject(DestroyRef);
  protected readonly t = inject(Language).texts;

  // From the address
  readonly carId = input.required<string>();
  readonly show = input<string>();

  private readonly history = computed(() => meansHistory(this.show()));
  /** The list the person came from. */
  protected readonly shown = computed(() => toShow(this.history()));
  protected readonly car = resource({
    params: () => this.carId(),
    loader: ({ params, abortSignal }) => readCar(this.api, params, abortSignal),
  });
  protected readonly missing = computed(() => doesNotExist(this.car.error()));
  protected readonly proposed: Partial<Expense> = { spentOn: todayInBulgaria() };
  protected readonly working = signal(false);
  protected readonly problem = signal<unknown>(undefined);
  protected draft!: Draft;

  ngOnInit(): void {
    // Not as a field: the number of the car is known only now
    this.draft = runInInjectionContext(this.injector, () => new Draft(`expense ${this.carId()}`));
  }

  protected async add(body: ExpenseDetails): Promise<void> {
    const carId = this.carId();
    const header = { 'Idempotency-Key': this.draft.keyFor(body) };
    this.working.set(true);
    this.problem.set(undefined);
    try {
      await answer(
        this.api.garage.POST('/garage/v1/cars/{carId}/expenses', { params: { path: { carId }, header }, body }),
      );
      this.draft.forget();
      // Whoever went somewhere else meanwhile is not fetched back
      if (this.leaving.destroyed) return;
      await this.router.navigate(['/cars', carId, 'expenses'], {
        queryParams: toShow(this.history() && isInHistory(body.kind)),
        replaceUrl: true,
        info: { expense: 'added' },
      });
    } catch (error) {
      this.problem.set(error);
    } finally {
      this.working.set(false);
    }
  }
}
