import { answer, type Api, ApiProblem, type Expense, type ExpenseKind, type ExpensePage } from '../../core/api/api';
import { refuseWhatIsNoCar } from '../../shared/unknown-car';

export const NO_EXPENSE = 'EXPENSE_NOT_FOUND';
/** The most the service gives at once. */
const LARGEST_PAGE = 100;

/** Which kinds are the service history, by the contract, in the order the kinds are offered. */
const IN_HISTORY: Record<ExpenseKind, boolean> = {
  MAINTENANCE: true,
  REPAIR: true,
  TYRES: true,
  PARKING: false,
  TOLL: false,
  WASH: false,
  FINE: false,
  OTHER: false,
};
export const KINDS = Object.keys(IN_HISTORY) as ExpenseKind[];
export const isInHistory = (kind: ExpenseKind | ''): boolean => !!kind && IN_HISTORY[kind];

/** How an address says which list it means. Every other value, and none, is the list of all. */
const HISTORY = 'history';
export const meansHistory = (show: string | undefined): boolean => show === HISTORY;
export const toShow = (history: boolean): { show?: string } => (history ? { show: HISTORY } : {});

/** One page of the expenses, newest first. */
export async function expensesOf(
  api: Api,
  carId: string,
  query: { history: boolean; size: number; after?: string },
  signal: AbortSignal,
): Promise<ExpensePage> {
  refuseWhatIsNoCar(carId);
  return answer(api.garage.GET('/garage/v1/cars/{carId}/expenses', { params: { path: { carId }, query }, signal }));
}

/** The service cannot be asked for one expense, so it is looked for page by page. */
export async function findExpense(api: Api, carId: string, expenseId: string, signal: AbortSignal): Promise<Expense> {
  let after: string | undefined;
  do {
    const page = await expensesOf(api, carId, { history: false, size: LARGEST_PAGE, after }, signal);
    const found = page.expenses.find((expense) => expense.expenseId === expenseId);
    if (found) return found;
    after = page.nextAfter;
  } while (after);
  throw new ApiProblem(NO_EXPENSE);
}
