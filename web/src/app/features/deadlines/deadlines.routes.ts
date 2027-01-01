import type { Routes } from '@angular/router';
import { title } from '../../core/title';

export const deadlines: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: title((t) => t.deadlines.title),
    loadComponent: () => import('./deadlines-page'),
  },
];
