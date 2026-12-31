import { answer, Api, ApiProblem, type Paper, type PaperKind } from '../../core/api/api';
import { isNumberOfACar, NO_CAR } from '../cars/car-in-address';

export const NO_PAPER = 'PAPER_NOT_FOUND';
/** The most the service gives at once. */
const PAGE = 100;

/** In the order they are offered. */
export const KINDS: readonly PaperKind[] = ['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX'];
export const isKind = (text: string | undefined): text is PaperKind => KINDS.some((kind) => kind === text);

/**
 * Every paper of the car, what ends last first. All pages, because they are sorted over all kinds: a kind that is not on
 * the first page can still have a paper on the next one.
 */
export async function papersOf(api: Api, carId: string, signal: AbortSignal): Promise<Paper[]> {
  if (!isNumberOfACar(carId)) throw new ApiProblem(NO_CAR);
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
