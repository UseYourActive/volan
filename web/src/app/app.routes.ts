import type { Routes } from '@angular/router';
import { title } from './core/title';
import { cars } from './features/cars/cars.routes';
import { costs } from './features/costs/costs.routes';
import { deadlines } from './features/deadlines/deadlines.routes';
import { expenses } from './features/expenses/expenses.routes';
import { fuel } from './features/fuel/fuel.routes';
import { papers } from './features/papers/papers.routes';

/** Every feature names its own pages in features/<feature>/<feature>.routes.ts. */
export const routes: Routes = [
  ...cars,
  ...costs,
  ...deadlines,
  ...expenses,
  ...fuel,
  ...papers,
  { path: '**', title: title((t) => t.app.notFound), loadComponent: () => import('./shared/not-found-page') },
];
