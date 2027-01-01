import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, type Car } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Confirm, type Question } from '../../shared/confirm';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { doesNotExist } from '../../shared/unknown-car';
import { LastExpenses } from '../expenses/last-expenses';
import { LastConsumption } from '../fuel/last-consumption';
import { EndsNext } from '../papers/ends-next';
import { readPapers } from '../papers/papers-of-car';
import { PapersSection } from '../papers/papers-section';
import { CarChoice } from './car-choice';
import { archive, bringBack, carInAddress } from './car-in-address';

type Done = 'saved' | 'archived' | 'restored' | 'paperAdded' | 'paperDeleted';

/** One car: what ends next, its papers and last expenses, then what is known about it. An archived one can only be read, until it is brought back. */
@Component({
  selector: 'app-car-page',
  imports: [
    CarChoice,
    EndsNext,
    LastConsumption,
    LastExpenses,
    Loading,
    MatButtonModule,
    PapersSection,
    Problem,
    RouterLink,
  ],
  templateUrl: './car-page.html',
  styleUrl: './car-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CarPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly leaving = inject(DestroyRef);
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;

  /** From the address. */
  readonly carId = input.required<string>();

  protected readonly car = carInAddress(this.carId);
  protected readonly papers = readPapers(this.carId);
  protected readonly missing = computed(() => doesNotExist(this.car.error()));
  /** What nobody filled in is left out together with its label. */
  protected readonly facts = computed(() => {
    if (!this.car.hasValue()) return [];
    const { plate, make, model, year, fuel } = this.car.value();
    const { carForm, fuels } = this.t();
    return [
      { label: carForm.plate, value: plate, whole: true },
      { label: carForm.make, value: make },
      { label: carForm.model, value: model },
      // As text: a year is no amount, so it never becomes "2,015"
      { label: carForm.year, value: year && String(year) },
      { label: carForm.fuel, value: fuel && fuels[fuel] },
    ].filter((fact) => fact.value);
  });
  // These belong to this car and are forgotten when the address names another one
  /** What was done with the car or its papers a moment ago. */
  protected readonly done = linkedSignal<string, Done | undefined>({
    source: this.carId,
    computation: () => undefined,
  });
  protected readonly working = linkedSignal<string, boolean>({ source: this.carId, computation: () => false });
  protected readonly problem = linkedSignal<string, unknown>({ source: this.carId, computation: () => undefined });

  constructor() {
    // It comes with the way here and not with the address or the history, so a reload does not say it again
    const { saved, paper } = (inject(Router).currentNavigation()?.extras.info ?? {}) as {
      saved?: boolean;
      paper?: 'paperAdded' | 'paperDeleted';
    };
    const done = saved ? 'saved' : paper;
    if (done) afterNextRender(() => this.done.set(done));
  }

  /** The papers were asked for at the same moment as the car, so mostly they failed with it. */
  protected again(): void {
    this.car.reload();
    if (this.papers.error()) this.papers.reload();
  }

  protected async archiveOrBringBack({ carId, archivedAt }: Car): Promise<void> {
    if (this.working() || (!archivedAt && !(await this.isSure()))) return;
    // Whoever went to another car meanwhile hears nothing about this one
    const stillHere = () => !this.leaving.destroyed && carId === this.carId();
    if (!stillHere()) return;
    this.working.set(true);
    this.problem.set(undefined);
    this.done.set(undefined);
    try {
      if (archivedAt) await bringBack(this.api, carId);
      const archived = archivedAt ? undefined : await archive(this.api, carId);
      if (!stillHere()) return;
      this.car.update((car) => archived ?? (car && { ...car, archivedAt: undefined }));
      this.done.set(archived ? 'archived' : 'restored');
    } catch (error) {
      if (stillHere()) this.problem.set(error);
    } finally {
      if (stillHere()) this.working.set(false);
    }
  }

  private async isSure(): Promise<boolean> {
    const { archiveTitle: title, archiveText: text, archive: yes, keep: no } = this.t().car;
    const question = this.dialog.open<Confirm, Question, boolean>(Confirm, { data: { title, text, yes, no } });
    return (await firstValueFrom(question.afterClosed())) === true;
  }
}
