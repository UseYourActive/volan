import type { Routes } from '@angular/router';
import { title } from '../../core/title';

export const costs: Routes = [
  {
    path: 'cars/:carId/costs',
    title: title((t) => t.costs.title),
    loadComponent: () => import('./costs-page'),
  },
];
