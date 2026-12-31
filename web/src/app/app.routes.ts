import { inject } from '@angular/core';
import type { Routes } from '@angular/router';
import { Language } from './core/texts/language';
import type { Texts } from './core/texts/en';

const title = (of: (texts: Texts) => string) => () => {
  const texts = inject(Language).texts();
  return `${of(texts)} – ${texts.app.name}`;
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'orders' },
  { path: 'cars', title: title((t) => t.cars.title), loadComponent: () => import('./features/cars/cars-page') },
  {
    path: 'cars/new',
    title: title((t) => t.newCar.title),
    loadComponent: () => import('./features/cars/new-car-page'),
  },
  {
    path: 'cars/archived',
    title: title((t) => t.archivedCars.title),
    data: { archived: true },
    loadComponent: () => import('./features/cars/cars-page'),
  },
  {
    path: 'cars/:carId',
    title: title((t) => t.car.title),
    loadComponent: () => import('./features/cars/car-page'),
  },
  {
    path: 'cars/:carId/edit',
    title: title((t) => t.editCar.title),
    loadComponent: () => import('./features/cars/edit-car-page'),
  },
  { path: 'orders', title: title((t) => t.orders.title), loadComponent: () => import('./features/orders/orders-page') },
  {
    path: 'orders/new',
    title: title((t) => t.newOrder.title),
    loadComponent: () => import('./features/orders/new-order-page'),
  },
  {
    path: 'orders/:orderId',
    title: title((t) => t.order.title),
    loadComponent: () => import('./features/orders/order-page'),
  },
  { path: '**', title: title((t) => t.app.notFound), loadComponent: () => import('./shared/not-found-page') },
];
