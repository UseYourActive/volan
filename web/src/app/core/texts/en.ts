import * as app from './en/app';
import * as cars from './en/cars';
import * as deadlines from './en/deadlines';
import * as expenses from './en/expenses';
import * as fuel from './en/fuel';
import * as papers from './en/papers';
import type { Same } from './same';

/** Every feature with its own file of texts. No two of them may have the same key: the later one would win in silence. */
export const FEATURES = { app, cars, deadlines, expenses, fuel, papers };

/** Every text a person can read. The other languages have the same keys, or the build fails. */
export const en = {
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

export type Texts = Same<typeof en>;
export type ProblemCode = keyof Texts['problem']['codes'];
