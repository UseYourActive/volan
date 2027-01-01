import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { Api, type Paper } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { dayAfter, daysFrom, today } from '../../shared/day';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { KINDS, papersOf } from './papers-of-car';

const PAGE = 20;

/** The papers on the page of a car: the current one of each kind, what ends first on top, and behind them the earlier ones. */
@Component({
  selector: 'app-papers-section',
  imports: [Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './papers-section.html',
  styleUrl: './papers-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A phone keeps the page open over night
  host: { '(document:visibilitychange)': 'now.set(today())' },
})
export class PapersSection {
  private readonly api = inject(Api);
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
          next: { kind: paper.kind, from: dayAfter(paper.validUntil), sort: paper.vignette?.sort },
        };
      }),
  );
  /** The kinds without a paper. */
  protected readonly missing = computed(() => KINDS.filter((kind) => !this.all().some((paper) => paper.kind === kind)));
  protected readonly earlier = computed(() => this.all().filter((paper) => !paper.current));
  protected readonly open = linkedSignal<string, boolean>({ source: this.carId, computation: () => false });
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
      })),
  );

  protected readonly hasMore = computed(() => this.earlier().length > this.limit());

  protected showMore(): void {
    this.limit.update((limit) => limit + PAGE);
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
