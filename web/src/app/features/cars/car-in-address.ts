import { inject, resource, type Signal } from '@angular/core';
import { answer, Api, ApiProblem, type Car } from '../../core/api/api';
import { readCar } from '../../shared/read-car';

const ARCHIVED = 'CAR_ARCHIVED';

/**
 * The car whose number stands in the address. Another number throws the old answer away, also one that is still coming.
 */
export function carInAddress(carId: Signal<string>) {
  const api = inject(Api);
  return resource({
    params: () => carId(),
    loader: ({ params, abortSignal }) => readCar(api, params, abortSignal),
  });
}

/** Both can be repeated: a second time changes nothing. */
export const archive = (api: Api, carId: string): Promise<Car> =>
  answer(api.garage.PUT('/garage/v1/cars/{carId}/archive', { params: { path: { carId } } }));
export const bringBack = (api: Api, carId: string): Promise<unknown> =>
  answer(api.garage.DELETE('/garage/v1/cars/{carId}/archive', { params: { path: { carId } } }));

export const isArchived = (error: unknown): boolean => error instanceof ApiProblem && error.code === ARCHIVED;
