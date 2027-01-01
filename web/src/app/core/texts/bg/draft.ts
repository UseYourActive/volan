import type { Same } from '../same';
import type * as en from '../en/draft';

export const texts: Same<typeof en.texts> = {
  draft: {
    kept: 'Запазихме въведеното. Проверете го и го запишете.',
    discard: 'Изтрий въведеното',
    discardTitle: 'Да бъде ли изтрито въведеното?',
    discardText: 'Всички полета на формата ще се изчистят. Въведеното не може да се върне.',
    keep: 'Остави го',
    discarded: 'Въведеното е изтрито.',
  },
};
