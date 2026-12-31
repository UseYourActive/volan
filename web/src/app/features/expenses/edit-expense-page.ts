import {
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
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { answer, Api, ApiProblem, type Expense, type ExpenseDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Confirm, type Question } from '../../shared/confirm';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { readCar } from '../../shared/read-car';
import { doesNotExist } from '../../shared/unknown-car';
import { ExpenseForm } from './expense-form';
import { findExpense, isInHistory, meansHistory, NO_EXPENSE, toShow } from './expenses-of-car';
import type { Done } from './expenses-page';

/** Corrects or deletes an expense. */
@Component({
  selector: 'app-edit-expense-page',
  imports: [ExpenseForm, Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './edit-expense-page.html',
  styleUrl: './expense-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class EditExpensePage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly leaving = inject(DestroyRef);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  // From the address
  readonly carId = input.required<string>();
  readonly expenseId = input.required<string>();
  readonly show = input<string>();

  private readonly history = computed(() => meansHistory(this.show()));
  /** The list the person came from. */
  protected readonly shown = computed(() => toShow(this.history()));
  private readonly path = computed(() => ({ carId: this.carId(), expenseId: this.expenseId() }));
  protected readonly known = resource({
    params: () => this.path(),
    loader: async ({ params: { carId, expenseId }, abortSignal }) => {
      const [car, expense] = await Promise.all([
        readCar(this.api, carId, abortSignal),
        findExpense(this.api, carId, expenseId, abortSignal),
      ]);
      return { car, expense };
    },
  });
  /** Trying again does not help then. */
  protected readonly missing = computed(() => {
    const error = this.known.error();
    return doesNotExist(error) || (error instanceof ApiProblem && error.code === NO_EXPENSE);
  });
  // These belong to the form of this expense and are forgotten with it
  protected readonly working = linkedSignal<unknown, 'saving' | 'deleting' | undefined>({
    source: this.path,
    computation: () => undefined,
  });
  protected readonly problem = linkedSignal<unknown, unknown>({ source: this.path, computation: () => undefined });

  protected async save(body: ExpenseDetails): Promise<void> {
    const params = { path: this.path() };
    const call = () => answer(this.api.garage.PUT('/garage/v1/cars/{carId}/expenses/{expenseId}', { params, body }));
    // What is no longer part of the history is not seen there
    await this.change('saving', call, 'changed', this.history() && isInHistory(body.kind));
  }

  protected async delete(expense: Expense): Promise<void> {
    const path = this.path();
    if (this.working() || !(await this.isSure(expense)) || path !== this.path()) return;
    const call = () =>
      answer(this.api.garage.DELETE('/garage/v1/cars/{carId}/expenses/{expenseId}', { params: { path } }));
    await this.change('deleting', call, 'deleted', this.history());
  }

  /** Then back to a list, which says what was done. */
  private async change(
    how: 'saving' | 'deleting',
    call: () => Promise<unknown>,
    expense: Done,
    history: boolean,
  ): Promise<void> {
    const path = this.path();
    // Whoever went somewhere else meanwhile is not fetched back
    const stillHere = () => !this.leaving.destroyed && path === this.path();
    if (this.working() || !stillHere()) return;
    this.working.set(how);
    this.problem.set(undefined);
    try {
      await call();
      if (!stillHere()) return;
      const to = { queryParams: toShow(history), replaceUrl: true, info: { expense } };
      await this.router.navigate(['/cars', path.carId, 'expenses'], to);
    } catch (error) {
      if (stillHere()) this.problem.set(error);
    } finally {
      if (stillHere()) this.working.set(undefined);
    }
  }

  /** Names the expense as it is kept, not as it is being typed. */
  private async isSure({ title: what, spentOn, totalCents }: Expense): Promise<boolean> {
    const { editExpense, editFill } = this.t();
    const { deleteTitle: title, deleteText, delete: yes } = editExpense;
    const text = deleteText(what, this.language.day(spentOn), this.language.money(totalCents));
    const question = this.dialog.open<Confirm, Question, boolean>(Confirm, {
      data: { title, text, yes, no: editFill.keep },
    });
    return (await firstValueFrom(question.afterClosed())) === true;
  }
}
