import { answer, type Api, type Car } from '../core/api/api';
import { refuseWhatIsNoCar } from './unknown-car';

export async function readCar(api: Api, carId: string, signal: AbortSignal): Promise<Car> {
  refuseWhatIsNoCar(carId);
  return answer(api.garage.GET('/garage/v1/cars/{carId}', { params: { path: { carId } }, signal }));
}
