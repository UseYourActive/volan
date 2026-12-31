/**
 * The forms that fit every cell of a column that is not empty. More than one: the person decides. When none fits all, it
 * is the one that fits most, or several when they fit equally many. None when no cell can be read, or all are empty.
 */
export function fittingForms<Form>(
  cells: readonly string[],
  forms: readonly Form[],
  fits: (cell: string, form: Form) => boolean,
): Form[] {
  const filled = cells.filter((cell) => cell.trim());
  const counted = forms.map((form) => ({ form, count: filled.filter((cell) => fits(cell, form)).length }));
  const most = Math.max(...counted.map(({ count }) => count));
  return most ? counted.filter(({ count }) => count === most).map(({ form }) => form) : [];
}
