import type { Routes } from '@angular/router';
import { title } from '../../core/title';

export const fuel: Routes = [
  {
    path: 'cars/:carId/fuel',
    title: title((t) => t.fuel.title),
    loadComponent: () => import('./fuel-page'),
  },
  {
    path: 'cars/:carId/fuel/new',
    title: title((t) => t.newFill.title),
    loadComponent: () => import('./new-fill-page'),
  },
  {
    path: 'cars/:carId/fuel/:fillId',
    title: title((t) => t.editFill.title),
    loadComponent: () => import('./edit-fill-page'),
  },
];
