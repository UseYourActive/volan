import type { Same } from '../same';
import type * as en from '../en/imports';

export const texts: Same<typeof en.texts> = {};

export const codes: Same<typeof en.codes> = {
  IMPORT_CHECK_OUTDATED: 'Нещо се е променило след проверката и нищо не е запазено. Проверете записите отново.',
};
