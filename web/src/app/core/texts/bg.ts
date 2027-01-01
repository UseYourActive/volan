import * as app from './bg/app';
import * as cars from './bg/cars';
import * as deadlines from './bg/deadlines';
import * as expenses from './bg/expenses';
import * as fuel from './bg/fuel';
import * as papers from './bg/papers';
import type { Texts } from './en';

export const bg: Texts = {
  ...app.texts,
  ...cars.texts,
  ...deadlines.texts,
  ...expenses.texts,
  ...fuel.texts,
  ...papers.texts,
  problem: {
    ...app.problem,
    codes: {
      ...app.codes,
      ...cars.codes,
      ...expenses.codes,
      ...fuel.codes,
      ...papers.codes,
    },
  },
};
