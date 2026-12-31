import { ApiProblem } from '../core/api/api';

const NO_CAR = 'CAR_NOT_FOUND';
const NUMBER = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** What cannot be a number of a car is not asked for: it is as unknown as a wrong one. */
export function refuseWhatIsNoCar(carId: string): void {
  if (!NUMBER.test(carId)) throw new ApiProblem(NO_CAR);
}

/** Trying again does not help then. */
export const doesNotExist = (error: unknown): boolean => error instanceof ApiProblem && error.code === NO_CAR;
