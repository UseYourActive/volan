import { answer, type Api, ApiProblem, type Fill, type FillPage, type Fuel } from '../../core/api/api';
import type { Texts } from '../../core/texts/en';
import { refuseWhatIsNoCar } from '../../shared/unknown-car';

export const NO_FILL = 'FILL_NOT_FOUND';
/** The most the service gives at once. */
const LARGEST_PAGE = 100;

/** What the amount of each fuel is measured in, in the order the fuels are offered. */
export const UNITS: Record<Fuel, keyof Texts['fuelUnits']> = {
  PETROL: 'LITRE',
  DIESEL: 'LITRE',
  LPG: 'LITRE',
  CNG: 'KILOGRAM',
  ELECTRIC: 'KWH',
};
export const FUELS = Object.keys(UNITS) as Fuel[];

/** One page of the fills, newest first. */
export async function fillsOf(
  api: Api,
  carId: string,
  query: { size: number; after?: string },
  signal: AbortSignal,
): Promise<FillPage> {
  refuseWhatIsNoCar(carId);
  return answer(api.garage.GET('/garage/v1/cars/{carId}/fills', { params: { path: { carId }, query }, signal }));
}

/** The service cannot be asked for one fill, so it is looked for page by page. */
export async function findFill(api: Api, carId: string, fillId: string, signal: AbortSignal): Promise<Fill> {
  let after: string | undefined;
  do {
    const page = await fillsOf(api, carId, { size: LARGEST_PAGE, after }, signal);
    const found = page.fills.find((fill) => fill.fillId === fillId);
    if (found) return found;
    after = page.nextAfter;
  } while (after);
  throw new ApiProblem(NO_FILL);
}

export const hasConsumption = (fill: Fill): fill is Fill & { consumptionPer100Km: number } =>
  typeof fill.consumptionPer100Km === 'number';

/**
 * Why the service gave no consumption for the fill at this place, by the same rule: it is measured from one full fill to
 * the next of the same fuel.
 *
 * @param fills newest first
 * @param isAll false while older ones are not loaded
 */
export function whyWithout(fills: readonly Fill[], at: number, isAll: boolean): keyof Texts['fuel']['without'] {
  const fill = fills[at];
  if (!fill) return 'unknown';
  if (!fill.full) return 'notFull';
  const older = fills.slice(at + 1).filter(({ fuel }) => fuel === fill.fuel);
  const place = older.findIndex(({ full }) => full);
  const lastFull = older[place];
  const since = lastFull ? older.slice(0, place) : older;
  if ([fill, ...since].some(({ missedBefore }) => missedBefore)) return 'missed';
  if (lastFull) return lastFull.odometerKm === fill.odometerKm ? 'noKilometres' : 'unknown';
  if (!isAll) return 'unknown';
  return fill.fuel === 'ELECTRIC' ? 'firstCharge' : 'firstTank';
}
