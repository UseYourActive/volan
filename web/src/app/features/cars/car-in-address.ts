import { inject, resource, type Signal } from '@angular/core';
import { answer, Api, ApiProblem, type Car } from '../../core/api/api';

const NOT_FOUND = 'CAR_NOT_FOUND';
const ARCHIVED = 'CAR_ARCHIVED';
const NUMBER_OF_A_CAR = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * The car whose number stands in the address. Another number throws the old answer away, also one that is still coming.
 * What cannot be a number of a car is not asked for: it is as unknown as a wrong one.
 */
export function carInAddress(carId: Signal<string>) {
  const api = inject(Api);
  return resource({
    params: () => carId(),
    loader: ({ params, abortSignal }) => {
      if (!NUMBER_OF_A_CAR.test(params)) return Promise.reject(new ApiProblem(NOT_FOUND));
      return answer(
        api.garage.GET('/garage/v1/cars/{carId}', { params: { path: { carId: params } }, signal: abortSignal }),
      );
    },
  });
}

/** Both can be repeated: a second time changes nothing. */
export const archive = (api: Api, carId: string): Promise<Car> =>
  answer(api.garage.PUT('/garage/v1/cars/{carId}/archive', { params: { path: { carId } } }));
export const bringBack = (api: Api, carId: string): Promise<unknown> =>
  answer(api.garage.DELETE('/garage/v1/cars/{carId}/archive', { params: { path: { carId } } }));

export const isArchived = (error: unknown): boolean => error instanceof ApiProblem && error.code === ARCHIVED;

/** Trying again does not help then. */
export const doesNotExist = (error: unknown): boolean => error instanceof ApiProblem && error.code === NOT_FOUND;
