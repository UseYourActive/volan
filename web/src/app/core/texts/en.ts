import * as app from './en/app';
import * as cars from './en/cars';
import * as costs from './en/costs';
import * as deadlines from './en/deadlines';
import * as draft from './en/draft';
import * as expenses from './en/expenses';
import * as fuel from './en/fuel';
import * as help from './en/help';
import * as imports from './en/imports';
import * as papers from './en/papers';
import * as sharing from './en/sharing';
import type { Same } from './same';

/** Every feature with its own file of texts. No two of them may have the same key: the later one would win in silence. */
export const FEATURES = { app, cars, costs, deadlines, draft, expenses, fuel, help, imports, papers, sharing };

/** Every text a person can read. The other languages have the same keys, or the build fails. */
export const en = {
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

export type Texts = Same<typeof en>;
export type ProblemCode = keyof Texts['problem']['codes'];
