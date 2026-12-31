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
import { answer, Api, ApiProblem, type Fill, type FillDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Confirm, type Question } from '../../shared/confirm';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { readCar } from '../../shared/read-car';
import { doesNotExist } from '../../shared/unknown-car';
import { FillForm } from './fill-form';
import { findFill, NO_FILL } from './fills-of-car';

/** Corrects or deletes a fill. */
@Component({
  selector: 'app-edit-fill-page',
  imports: [FillForm, Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './edit-fill-page.html',
  styleUrl: './fill-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class EditFillPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly leaving = inject(DestroyRef);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  // From the address
  readonly carId = input.required<string>();
  readonly fillId = input.required<string>();

  protected readonly known = resource({
    params: () => ({ carId: this.carId(), fillId: this.fillId() }),
    loader: async ({ params: { carId, fillId }, abortSignal }) => {
      const [car, fill] = await Promise.all([
        readCar(this.api, carId, abortSignal),
        findFill(this.api, carId, fillId, abortSignal),
      ]);
      return { car, fill };
    },
  });
  /** Trying again does not help then. */
  protected readonly missing = computed(() => {
    const error = this.known.error();
    return doesNotExist(error) || (error instanceof ApiProblem && error.code === NO_FILL);
  });
  // These belong to the form of this fill and are forgotten with it
  protected readonly working = linkedSignal<string, 'saving' | 'deleting' | undefined>({
    source: this.fillId,
    computation: () => undefined,
  });
  protected readonly problem = linkedSignal<string, unknown>({ source: this.fillId, computation: () => undefined });

  protected async save(body: FillDetails): Promise<void> {
    const path = { carId: this.carId(), fillId: this.fillId() };
    await this.change('saving', 'changed', () =>
      answer(this.api.garage.PUT('/garage/v1/cars/{carId}/fills/{fillId}', { params: { path }, body })),
    );
  }

  protected async delete(fill: Fill): Promise<void> {
    const path = { carId: this.carId(), fillId: this.fillId() };
    if (this.working() || !(await this.isSure(fill)) || path.fillId !== this.fillId()) return;
    await this.change('deleting', 'deleted', () =>
      answer(this.api.garage.DELETE('/garage/v1/cars/{carId}/fills/{fillId}', { params: { path } })),
    );
  }

  /** Then back to the fills, where the page says what was done. */
  private async change(
    how: 'saving' | 'deleting',
    done: 'changed' | 'deleted',
    call: () => Promise<unknown>,
  ): Promise<void> {
    const [carId, fillId] = [this.carId(), this.fillId()];
    // Whoever went somewhere else meanwhile is not fetched back
    const stillHere = () => !this.leaving.destroyed && fillId === this.fillId();
    if (this.working() || !stillHere()) return;
    this.working.set(how);
    this.problem.set(undefined);
    try {
      await call();
      if (stillHere()) await this.router.navigate(['/cars', carId, 'fuel'], { replaceUrl: true, info: { fill: done } });
    } catch (error) {
      if (stillHere()) this.problem.set(error);
    } finally {
      if (stillHere()) this.working.set(undefined);
    }
  }

  /** Names the fill as it is kept, not as it is being typed. */
  private async isSure({ filledOn, odometerKm }: Fill): Promise<boolean> {
    const { deleteTitle: title, deleteText, delete: yes, keep: no } = this.t().editFill;
    const text = deleteText(this.language.day(filledOn), this.language.kilometres(odometerKm));
    const question = this.dialog.open<Confirm, Question, boolean>(Confirm, { data: { title, text, yes, no } });
    return (await firstValueFrom(question.afterClosed())) === true;
  }
}
