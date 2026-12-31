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
import { Api, type Expense, type ExpensePage } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { readCar } from '../../shared/read-car';
import { doesNotExist } from '../../shared/unknown-car';
import { expensesOf, meansHistory, toShow } from './expenses-of-car';

const PAGE = 20;
/** What a person did in a form before they came here. */
export type Done = 'added' | 'changed' | 'deleted';

/** What was done to a car and what it cost, newest first: all of it, or only the service history. */
@Component({
  selector: 'app-expenses-page',
  imports: [Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './expenses-page.html',
  styleUrl: './expenses-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ExpensesPage {
  private readonly api = inject(Api);
  private readonly language = inject(Language);
  private readonly leaving = new AbortController();
  protected readonly t = this.language.texts;
  protected readonly toHistory = toShow(true);

  // From the address
  readonly carId = input.required<string>();
  readonly show = input<string>();

  protected readonly history = computed(() => meansHistory(this.show()));
  /** Goes with every link, so that the way back leads to the same list. */
  protected readonly shown = computed(() => toShow(this.history()));
  protected readonly list = computed(() => (this.history() ? 'history' : 'all'));
  /** What the list answers. Whatever belongs to one list is forgotten when another one is asked for. */
  private readonly question = computed(() => ({ carId: this.carId(), history: this.history() }));

  // The car by itself: it stays when only the choice changes
  protected readonly car = resource({
    params: () => this.carId(),
    loader: ({ params, abortSignal }) => readCar(this.api, params, abortSignal),
  });
  protected readonly first = resource({
    params: () => this.question(),
    loader: ({ params: { carId, history }, abortSignal }) =>
      expensesOf(this.api, carId, { history, size: PAGE }, abortSignal),
  });
  /** One problem is enough: when both failed, it is mostly for the same reason. */
  protected readonly failed = computed(() => this.car.error() ?? this.first.error());
  protected readonly missing = computed(() => doesNotExist(this.failed()));

  private readonly loaded = linkedSignal<ExpensePage | undefined>(() =>
    this.first.hasValue() ? this.first.value() : undefined,
  );
  protected readonly loadingMore = linkedSignal({ source: this.question, computation: () => false });
  protected readonly problem = linkedSignal<unknown, unknown>({ source: this.question, computation: () => undefined });
  protected readonly done = linkedSignal<unknown, Done | undefined>({
    source: this.question,
    computation: () => undefined,
  });

  protected readonly hasMore = computed(() => !!this.loaded()?.nextAfter);
  protected readonly count = computed(() => this.loaded()?.expenses.length ?? 0);
  protected readonly months = computed(() => {
    const { expenses: texts } = this.t();
    const months = new Map<string, Expense[]>();
    for (const expense of this.loaded()?.expenses ?? []) {
      const key = expense.spentOn.slice(0, 7);
      months.set(key, [...(months.get(key) ?? []), expense]);
    }
    return [...months].map(([key, expenses], at) => {
      // The next page can begin in the same month: its sum would be wrong until then
      const mayGoOn = this.hasMore() && at === months.size - 1;
      const cents = expenses.reduce((sum, { totalCents }) => sum + totalCents, 0);
      return {
        key,
        name: this.language.month(`${key}-01`),
        sum: mayGoOn ? texts.notAll : texts.sum(this.language.money(cents)),
        rows: expenses.map((expense) => this.row(expense)),
      };
    });
  });

  constructor() {
    // It comes with the way here and not with the address or the history, so a reload does not say it again
    const { expense } = (inject(Router).currentNavigation()?.extras.info ?? {}) as { expense?: Done };
    if (expense) afterNextRender(() => this.done.set(expense));
    inject(DestroyRef).onDestroy(() => this.leaving.abort());
  }

  protected again(): void {
    if (this.car.error()) this.car.reload();
    if (this.first.error()) this.first.reload();
  }

  protected async showMore(): Promise<void> {
    const [question, before] = [this.question(), this.loaded()];
    if (this.loadingMore() || !before?.nextAfter) return;
    // Whoever chose the other list or another car meanwhile does not see these expenses there
    const stillAsked = () => !this.leaving.signal.aborted && question === this.question();
    this.loadingMore.set(true);
    this.problem.set(undefined);
    try {
      const { carId, history } = question;
      const query = { history, size: PAGE, after: before.nextAfter };
      const next = await expensesOf(this.api, carId, query, this.leaving.signal);
      if (stillAsked()) this.loaded.set({ ...next, expenses: [...before.expenses, ...next.expenses] });
    } catch (error) {
      if (stillAsked()) this.problem.set(error);
    } finally {
      if (stillAsked()) this.loadingMore.set(false);
    }
  }

  private row({ expenseId, kind, spentOn, totalCents, title, odometerKm, workshop = '', note = '' }: Expense) {
    const day = this.language.day(spentOn);
    const kilometres = typeof odometerKm === 'number' ? this.language.kilometres(odometerKm) : '';
    const kindName = this.t().expenseKinds[kind];
    const price = this.language.money(totalCents);
    // A value that is not known goes together with its dot
    const line = (...values: string[]) => values.filter(Boolean).join(' · ');
    const [when, who] = [line(day, kilometres.replaceAll(' ', '\u00a0')), line(kindName, workshop)];
    return { expenseId, title, kind: kindName, day, kilometres, workshop, note, price, when, who };
  }
}
