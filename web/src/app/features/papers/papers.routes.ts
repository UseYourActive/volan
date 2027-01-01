import type { Routes } from '@angular/router';
import { title } from '../../core/title';
import { isDay } from '../../shared/day';
import { isKind } from './papers-of-car';

export const papers: Routes = [
  {
    path: 'cars/:carId/papers/new',
    title: title((t, { queryParams }) => {
      const { kind, from } = queryParams as Record<string, string | undefined>;
      return isKind(kind) ? (isDay(from) ? t.papers.renew : t.papers.add)[kind] : t.newPaper.title;
    }),
    loadComponent: () => import('./new-paper-page'),
  },
  {
    path: 'cars/:carId/papers/:paperId',
    title: title((t) => t.editPaper.title),
    loadComponent: () => import('./edit-paper-page'),
  },
];
