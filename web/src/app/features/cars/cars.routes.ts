import type { Routes } from '@angular/router';
import { title } from '../../core/title';

export const cars: Routes = [
  { path: 'cars', title: title((t) => t.cars.title), loadComponent: () => import('./cars-page') },
  {
    path: 'cars/new',
    title: title((t) => t.newCar.title),
    loadComponent: () => import('./new-car-page'),
  },
  {
    path: 'cars/archived',
    title: title((t) => t.archivedCars.title),
    data: { archived: true },
    loadComponent: () => import('./cars-page'),
  },
  {
    path: 'cars/:carId',
    title: title((t) => t.car.title),
    loadComponent: () => import('./car-page'),
  },
  {
    path: 'cars/:carId/edit',
    title: title((t) => t.editCar.title),
    loadComponent: () => import('./edit-car-page'),
  },
];
