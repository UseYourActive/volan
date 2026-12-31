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
import { answer, Api, ApiProblem, type Paper, type PaperDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Confirm, type Question } from '../../shared/confirm';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { doesNotExist } from '../../shared/unknown-car';
import { PaperForm } from './paper-form';
import { NO_PAPER, papersOf } from './papers-of-car';

/** Corrects or deletes a paper. */
@Component({
  selector: 'app-edit-paper-page',
  imports: [Loading, MatButtonModule, PaperForm, Problem, RouterLink],
  templateUrl: './edit-paper-page.html',
  styleUrl: './edit-paper-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class EditPaperPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly leaving = inject(DestroyRef);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  // From the address
  readonly carId = input.required<string>();
  readonly paperId = input.required<string>();

  /** The service cannot be asked for one paper, so it is looked for in the list. */
  protected readonly paper = resource({
    params: () => ({ carId: this.carId(), paperId: this.paperId() }),
    loader: async ({ params, abortSignal }) => {
      const all = await papersOf(this.api, params.carId, abortSignal);
      const found = all.find((paper) => paper.paperId === params.paperId);
      if (!found) throw new ApiProblem(NO_PAPER);
      return found;
    },
  });
  /** Trying again does not help then. */
  protected readonly missing = computed(() => {
    const error = this.paper.error();
    return doesNotExist(error) || (error instanceof ApiProblem && error.code === NO_PAPER);
  });
  // These belong to the form of this paper and are forgotten with it
  protected readonly working = linkedSignal<string, 'saving' | 'deleting' | undefined>({
    source: this.paperId,
    computation: () => undefined,
  });
  protected readonly problem = linkedSignal<string, unknown>({ source: this.paperId, computation: () => undefined });

  protected async save(body: PaperDetails): Promise<void> {
    const path = { carId: this.carId(), paperId: this.paperId() };
    await this.change('saving', { saved: true }, () =>
      answer(this.api.garage.PUT('/garage/v1/cars/{carId}/papers/{paperId}', { params: { path }, body })),
    );
  }

  protected async delete(paper: Paper): Promise<void> {
    const path = { carId: this.carId(), paperId: this.paperId() };
    if (this.working() || !(await this.isSure(paper)) || path.paperId !== this.paperId()) return;
    await this.change('deleting', { paper: 'paperDeleted' }, () =>
      answer(this.api.garage.DELETE('/garage/v1/cars/{carId}/papers/{paperId}', { params: { path } })),
    );
  }

  /** Then back to the car, which says what was done. */
  private async change(how: 'saving' | 'deleting', info: object, call: () => Promise<unknown>): Promise<void> {
    const [carId, paperId] = [this.carId(), this.paperId()];
    // Whoever went somewhere else meanwhile is not fetched back
    const stillHere = () => !this.leaving.destroyed && paperId === this.paperId();
    if (this.working() || !stillHere()) return;
    this.working.set(how);
    this.problem.set(undefined);
    try {
      await call();
      if (stillHere()) await this.router.navigate(['/cars', carId], { replaceUrl: true, info });
    } catch (error) {
      if (stillHere()) this.problem.set(error);
    } finally {
      if (stillHere()) this.working.set(undefined);
    }
  }

  /** Names the paper as it is kept, not as it is being typed. */
  private async isSure({ kind, validFrom, validUntil }: Paper): Promise<boolean> {
    const { editPaper, paperKinds, papers } = this.t();
    const { deleteTitle: title, deleteText, delete: yes, keep: no } = editPaper;
    const name = papers.named(paperKinds[kind], this.language.day(validFrom), this.language.day(validUntil));
    const question = this.dialog.open<Confirm, Question, boolean>(Confirm, {
      data: { title, text: deleteText(name), yes, no },
    });
    return (await firstValueFrom(question.afterClosed())) === true;
  }
}
