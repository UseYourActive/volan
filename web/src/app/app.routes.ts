import { inject } from '@angular/core';
import type { ActivatedRouteSnapshot, Routes } from '@angular/router';
import { Language } from './core/texts/language';
import type { Texts } from './core/texts/en';
import { isDay } from './shared/day';

const title = (of: (texts: Texts, route: ActivatedRouteSnapshot) => string) => (route: ActivatedRouteSnapshot) => {
  const texts = inject(Language).texts();
  return `${of(texts, route)} – ${texts.app.name}`;
};

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: title((t) => t.deadlines.title),
    loadComponent: () => import('./features/deadlines/deadlines-page'),
  },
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
  {
    path: 'cars/:carId/papers/new',
    title: title((t, { queryParams }) =>
      isDay(queryParams['from'] as string | undefined) ? t.newPaper.renew : t.newPaper.title,
    ),
    loadComponent: () => import('./features/papers/new-paper-page'),
  },
  {
    path: 'cars/:carId/papers/:paperId',
    title: title((t) => t.editPaper.title),
    loadComponent: () => import('./features/papers/edit-paper-page'),
  },
  {
    path: 'cars/:carId/fuel',
    title: title((t) => t.fuel.title),
    loadComponent: () => import('./features/fuel/fuel-page'),
  },
  {
    path: 'cars/:carId/fuel/new',
    title: title((t) => t.newFill.title),
    loadComponent: () => import('./features/fuel/new-fill-page'),
  },
  {
    path: 'cars/:carId/fuel/:fillId',
    title: title((t) => t.editFill.title),
    loadComponent: () => import('./features/fuel/edit-fill-page'),
  },
  {
    path: 'cars/:carId/expenses',
    title: title((t) => t.expenses.title),
    loadComponent: () => import('./features/expenses/expenses-page'),
  },
  {
    path: 'cars/:carId/expenses/new',
    title: title((t) => t.newExpense.title),
    loadComponent: () => import('./features/expenses/new-expense-page'),
  },
  {
    path: 'cars/:carId/expenses/:expenseId',
    title: title((t) => t.editExpense.title),
    loadComponent: () => import('./features/expenses/edit-expense-page'),
  },
  { path: '**', title: title((t) => t.app.notFound), loadComponent: () => import('./shared/not-found-page') },
];
