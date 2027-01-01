import * as app from './bg/app';
import * as cars from './bg/cars';
import * as costs from './bg/costs';
import * as deadlines from './bg/deadlines';
import * as draft from './bg/draft';
import * as expenses from './bg/expenses';
import * as fuel from './bg/fuel';
import * as help from './bg/help';
import * as imports from './bg/imports';
import * as papers from './bg/papers';
import * as sharing from './bg/sharing';
import type { Texts } from './en';

export const bg: Texts = {
  ...app.texts,
  ...cars.texts,
  ...costs.texts,
  ...deadlines.texts,
  ...draft.texts,
  ...expenses.texts,
  ...fuel.texts,
  ...help.texts,
  ...imports.texts,
  ...papers.texts,
  ...sharing.texts,
  problem: {
    ...app.problem,
    codes: {
      ...app.codes,
      ...cars.codes,
      ...deadlines.codes,
      ...expenses.codes,
      ...fuel.codes,
      ...imports.codes,
      ...papers.codes,
      ...sharing.codes,
    },
  },
};
