export const texts = {
  expenseKinds: {
    MAINTENANCE: 'Maintenance',
    REPAIR: 'Repair',
    TYRES: 'Tyres',
    PARKING: 'Parking',
    TOLL: 'Toll',
    WASH: 'Wash',
    FINE: 'Fine',
    OTHER: 'Other',
  },
  expenses: {
    title: 'Expenses and service history',
    note: 'Note an expense',
    back: 'Back to the expenses',
    shows: 'What is shown',
    /** By what is chosen: every expense, or only the service history. */
    all: { name: 'All', loading: 'Loading the expenses' },
    history: { name: 'Service history', loading: 'Loading the service history' },
    empty: {
      all: 'There are no expenses yet. Note the next one: a repair, parking or a fine.',
      history:
        'Nothing is here yet. Note maintenance, a repair or tyres, and it becomes the service history of this car.',
    },
    emptyArchived: { all: 'This car has no expenses.', history: 'This car has no service history.' },
    /** On the page of a car. */
    last: { title: 'Last expenses', loading: 'Loading the last expenses', empty: 'No expenses noted yet' },
    expense: 'Expense',
    day: 'Day',
    workshop: 'Workshop',
    kilometres: 'Kilometres',
    price: 'Price',
    sum: (price: string) => `Sum: ${price}`,
    notAll: 'Not all shown yet',
    shown: (count: number) => (count === 1 ? '1 expense' : `${count} expenses`),
    more: 'Show more',
    added: 'The expense was noted.',
    changed: 'The changes are saved.',
    deleted: 'The expense was deleted.',
  },
  newExpense: { title: 'Note an expense', add: 'Note the expense', adding: 'Noting the expense' },
  editExpense: {
    title: 'Change an expense',
    loading: 'Loading the expense',
    delete: 'Delete the expense',
    deleteTitle: 'Delete this expense?',
    deleteText: (title: string, day: string, price: string) =>
      `${title}, ${day}, ${price}. It is deleted for good and cannot be brought back.`,
  },
  expenseForm: {
    kindMissing: 'Choose what kind of expense it is.',
    title: 'What it was for',
    titleHint: 'Such as Oil and filters',
    titleMissing: 'Write what it was for.',
    titleTooLong: 'Write at most 100 characters.',
    workshopHint: 'Who did it',
    workshopTooLong: 'Write at most 80 characters.',
    priceHint: 'Such as 180.00',
    priceWrong: 'Write what you paid, from 0 to 1,000,000, such as 180.00.',
    noteHint: 'Such as what to look at next time',
    noteTooLong: 'Write at most 1,000 characters.',
  },
};

/** What a person reads for a code of the contract. */
export const codes = {
  EXPENSE_NOT_FOUND: 'This expense does not exist.',
};
