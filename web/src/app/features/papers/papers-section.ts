import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { answer, Api, type Paper } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { dayAfter, daysFrom, today } from '../../shared/day';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { type Mark, PaperParts } from './paper-parts';
import { KINDS, papersOf, partsOf } from './papers-of-car';

const PAGE = 20;
const hasOpenPart = (paper: Paper) => partsOf(paper).some(({ paid }) => !paid);
const placeOf = ({ paperId }: Paper, dueOn: string) => `${paperId} ${dueOn}`;

/** The papers on the page of a car: the current one of each kind, what ends first on top, and behind them the earlier ones. */
@Component({
  selector: 'app-papers-section',
  imports: [Loading, MatButtonModule, PaperParts, Problem, RouterLink],
  templateUrl: './papers-section.html',
  styleUrl: './papers-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A phone keeps the page open over night
  host: { '(document:visibilitychange)': 'now.set(today())' },
})
export class PapersSection {
  private readonly api = inject(Api);
  private readonly leaving = inject(DestroyRef);
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly today = today;
  protected readonly now = signal(today());

  readonly carId = input.required<string>();
  /** Then the papers can only be read. */
  readonly archived = input(false);

  protected readonly papers = resource({
    params: () => this.carId(),
    loader: ({ params, abortSignal }) => papersOf(this.api, params, abortSignal),
  });
  private readonly all = computed(() => (this.papers.hasValue() ? this.papers.value() : []));
  protected readonly current = computed(() =>
    this.all()
      .filter((paper) => paper.current)
      .sort((a, b) => a.validUntil.localeCompare(b.validUntil))
      .map((paper) => {
        const days = daysFrom(this.now(), paper.validUntil);
        return {
          ...paper,
          ended: days < 0,
          ends: this.t().papers.ends(days, this.language.day(paper.validUntil)),
          begins:
            daysFrom(this.now(), paper.validFrom) > 0
              ? this.t().papers.begins(this.language.day(paper.validFrom))
              : undefined,
          more: [this.detailsOf(paper), this.priceOf(paper), paper.note].filter(Boolean).join(' · '),
          next: { kind: paper.kind, from: this.nextOf(paper), sort: paper.vignette?.sort },
          parts: partsOf(paper).length > 0,
          ticked: this.tickedOf(paper),
        };
      }),
  );
  /** The kinds without a paper. */
  protected readonly missing = computed(() => KINDS.filter((kind) => !this.all().some((paper) => paper.kind === kind)));
  protected readonly earlier = computed(() => this.all().filter((paper) => !paper.current));
  /** What was ticked here, as the paper and the day of its part. */
  private readonly ticked = linkedSignal<string, readonly string[]>({ source: this.carId, computation: () => [] });
  /** Open from the beginning when a part of one is not paid: a renewed paper can still have such a part. */
  protected readonly open = linkedSignal<string, boolean>({
    source: () => `${this.carId()} ${this.earlier().some(hasOpenPart)}`,
    computation: (now, before) => {
      const [carId = '', toPay] = now.split(' ');
      return toPay === 'true' || (!!before?.source.startsWith(carId) && before.value);
    },
  });
  private readonly limit = linkedSignal<string, number>({ source: this.carId, computation: () => PAGE });
  protected readonly shown = computed(() =>
    this.earlier()
      .slice(0, this.limit())
      .map((paper) => ({
        ...paper,
        name: this.t().papers.named(
          this.t().paperKinds[paper.kind],
          this.language.day(paper.validFrom),
          this.language.day(paper.validUntil),
        ),
        more: [this.detailsOf(paper), paper.note].filter(Boolean).join(' · '),
        price: this.priceOf(paper),
        parts: hasOpenPart(paper) || this.tickedOf(paper).length > 0,
        ticked: this.tickedOf(paper),
      })),
  );

  protected readonly hasMore = computed(() => this.earlier().length > this.limit());

  protected showMore(): void {
    this.limit.update((limit) => limit + PAGE);
  }

  /** Says it to the service and takes over its answer, so nothing is loaded again. */
  protected readonly mark: Mark = async (paper, dueOn, paid) => {
    const carId = this.carId();
    const path = { carId, paperId: paper.paperId, dueOn };
    const now = await answer(
      this.api.garage.PUT('/garage/v1/cars/{carId}/papers/{paperId}/payments/{dueOn}', {
        params: { path },
        body: { paid },
      }),
    );
    if (this.leaving.destroyed || carId !== this.carId() || !this.papers.hasValue()) return;
    this.papers.update((all) => all?.map((one) => (one.paperId === now.paperId ? now : one)));
    const place = placeOf(paper, dueOn);
    this.ticked.update((all) => [...all.filter((one) => one !== place), ...(paid ? [place] : [])]);
  };

  private tickedOf(paper: Paper): string[] {
    return partsOf(paper)
      .map(({ dueOn }) => dueOn)
      .filter((dueOn) => this.ticked().includes(placeOf(paper, dueOn)));
  }

  /** A tax is for a year, also when its last day to pay is in the next one. */
  private nextOf({ kind, tax, validUntil }: Paper): string {
    return kind === 'TAX' ? `${(tax?.year ?? Number(validUntil.slice(0, 4))) + 1}-01-01` : dayAfter(validUntil);
  }

  /** The sort of a vignette, or the result and the kilometres of an inspection. Older papers have none of it. */
  private detailsOf({ inspection, vignette }: Paper): string {
    const { inspectionResults, vignetteSorts } = this.t();
    if (vignette) return vignetteSorts[vignette.sort];
    if (!inspection) return '';
    const { result, odometerKm } = inspection;
    const kilometres = typeof odometerKm === 'number' ? this.language.kilometres(odometerKm) : '';
    return [inspectionResults[result], kilometres].filter(Boolean).join(' · ');
  }

  /** A free one costs 0; without a price nothing is said. */
  private priceOf({ priceCents }: Paper): string {
    return typeof priceCents === 'number' ? this.language.money(priceCents) : '';
  }
}
