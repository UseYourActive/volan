import type { Routes } from '@angular/router';
import { title } from '../../core/title';

export const expenses: Routes = [
  {
    path: 'cars/:carId/expenses',
    title: title((t) => t.expenses.title),
    loadComponent: () => import('./expenses-page'),
  },
  {
    path: 'cars/:carId/expenses/new',
    title: title((t) => t.newExpense.title),
    loadComponent: () => import('./new-expense-page'),
  },
  {
    path: 'cars/:carId/expenses/:expenseId',
    title: title((t) => t.editExpense.title),
    loadComponent: () => import('./edit-expense-page'),
  },
];
