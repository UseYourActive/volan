import type { Routes } from '@angular/router';
import { title } from '../../core/title';
import { isDay } from '../../shared/day';

export const papers: Routes = [
  {
    path: 'cars/:carId/papers/new',
    title: title((t, { queryParams }) =>
      isDay(queryParams['from'] as string | undefined) ? t.newPaper.renew : t.newPaper.title,
    ),
    loadComponent: () => import('./new-paper-page'),
  },
  {
    path: 'cars/:carId/papers/:paperId',
    title: title((t) => t.editPaper.title),
    loadComponent: () => import('./edit-paper-page'),
  },
];
