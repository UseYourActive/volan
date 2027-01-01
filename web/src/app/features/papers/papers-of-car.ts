import {
  answer,
  type Api,
  type InspectionResult,
  type Paper,
  type PaperKind,
  type Payment,
  type VignetteSort,
} from '../../core/api/api';
import { dayAfter } from '../../shared/day';
import { refuseWhatIsNoCar } from '../../shared/unknown-car';

export const NO_PAPER = 'PAPER_NOT_FOUND';
/** The most the service gives at once. */
const PAGE = 100;

/** In the order they are offered. */
export const KINDS: readonly PaperKind[] = ['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX'];
export const isKind = (text: string | undefined): text is PaperKind => KINDS.some((kind) => kind === text);

/** In the order they are offered: the shortest first. */
export const SORTS: readonly VignetteSort[] = ['DAY', 'WEEKEND', 'WEEK', 'MONTH', 'QUARTER', 'YEAR'];
export const isSort = (text: string | undefined): text is VignetteSort => SORTS.some((sort) => sort === text);
export const RESULTS: readonly InspectionResult[] = ['PASSED', 'FAILED', 'NOT_YET_INSPECTED'];

/** Of an insurance or a tax, the earliest first. Older ones, and the other kinds, have none. */
export const partsOf = ({ insurance, tax }: Pick<Paper, 'insurance' | 'tax'>): readonly Payment[] =>
  (insurance ?? tax)?.payments ?? [];

/** The day the next paper of this kind can begin. A tax is for a year, also when its last day to pay is in the next one. */
export const firstDayAfter = ({ kind, tax, validUntil }: Pick<Paper, 'kind' | 'tax' | 'validUntil'>): string =>
  kind === 'TAX' ? `${(tax?.year ?? Number(validUntil.slice(0, 4))) + 1}-01-01` : dayAfter(validUntil);

/**
 * Every paper of the car, what ends last first. All pages, because they are sorted over all kinds: a kind that is not on
 * the first page can still have a paper on the next one.
 */
export async function papersOf(api: Api, carId: string, signal: AbortSignal): Promise<Paper[]> {
  refuseWhatIsNoCar(carId);
  const all: Paper[] = [];
  let after: string | undefined;
  do {
    const page = await answer(
      api.garage.GET('/garage/v1/cars/{carId}/papers', {
        params: { path: { carId }, query: { size: PAGE, after } },
        signal,
      }),
    );
    all.push(...page.papers);
    after = page.nextAfter;
  } while (after);
  return all;
}
