import type { Same } from '../same';
import type * as en from '../en/papers';

export const texts: Same<typeof en.texts> = {
  paperKinds: { INSURANCE: 'Застраховка', INSPECTION: 'Технически преглед', VIGNETTE: 'Винетка', TAX: 'Данък' },
  papers: {
    title: 'Документи',
    loading: 'Документите се зареждат',
    empty: 'Още няма документи. Добавете този, който е у вас.',
    emptyArchived: 'Тази кола няма документи.',
    none: 'Още не е добавено',
    add: {
      INSURANCE: 'Добави застраховка',
      INSPECTION: 'Добави преглед',
      VIGNETTE: 'Добави винетка',
      TAX: 'Добави данък',
    },
    renew: {
      INSURANCE: 'Поднови застраховката',
      INSPECTION: 'Поднови прегледа',
      VIGNETTE: 'Поднови винетката',
      TAX: 'Добави следващия данък',
    },
    ends: (days, date) => {
      if (days === 0) return `Изтича днес, на ${date}`;
      if (days === 1) return `Изтича утре, на ${date}`;
      if (days === -1) return `Изтече вчера, на ${date}`;
      return days > 0 ? `Изтича след ${days} дни, на ${date}` : `Изтече преди ${-days} дни, на ${date}`;
    },
    begins: (date) => `Започва на ${date}`,
    earlier: (count) => `Предишни документи (${count})`,
    paper: 'Документ',
    price: 'Цена',
    named: (kind, first, last) => `${kind}, от ${first} до ${last}`,
    shown: (count) => (count === 1 ? '1 документ' : `${count} документа`),
    more: 'Покажи още',
  },
  newPaper: {
    title: 'Добави документ',
    renew: 'Поднови документ',
    add: 'Добави документа',
    adding: 'Документът се добавя',
  },
  editPaper: {
    title: 'Промени документ',
    loading: 'Документът се зарежда',
    save: 'Запази промените',
    saving: 'Промените се запазват',
    delete: 'Изтрий документа',
    deleteTitle: 'Да бъде ли изтрит документът?',
    // Without a second full stop: a Bulgarian date ends with "г."
    deleteText: (paper) => `${paper.replace(/\.$/, '')}. Изтрива се завинаги и не може да се върне.`,
    keep: 'Остави го',
  },
  paperForm: {
    kind: 'Вид',
    kindMissing: 'Изберете вида на документа.',
    first: 'Първи ден',
    firstMissing: 'Изберете първия ден.',
    last: 'Последен ден',
    lastHint: 'За данък: последният ден за плащане',
    lastMissing: 'Изберете последния ден.',
    lastTooEarly: (first) => `Изберете ${first} или по-късен ден.`,
    yearWrong: 'Напишете година от 1900 до 9999.',
    price: 'Цена в евро',
    priceHint: 'Например 250,00',
    priceWrong: 'Напишете сума от 0 до 100 000, например 250,00.',
    note: 'Бележка',
    noteHint: 'Например къде е купен',
    noteTooLong: 'Напишете най-много 200 знака.',
  },
};

export const codes: Same<typeof en.codes> = {
  PAPER_NOT_FOUND: 'Няма такъв документ.',
  PAPER_ENDS_BEFORE_IT_BEGINS: 'Последният ден е преди първия. Изберете по-късен последен ден.',
  FAILED_INSPECTION_ENDS_THE_SAME_DAY:
    'Неуспешният преглед важи само за деня, в който е направен. Изберете същия последен ден.',
  PAYMENT_NOT_FOUND: 'Няма вноска с този срок.',
  PAYMENT_OUTSIDE_THE_PAPER: 'Срокът на една вноска е преди първия или след последния ден. Изберете ден между тях.',
  PAPER_KIND_IS_FIXED: 'Видът на документа не може да се промени. Изтрийте го и добавете нов.',
};
