import type { Same } from '../same';
import type * as en from '../en/papers';

export const texts: Same<typeof en.texts> = {
  paperKinds: { INSURANCE: 'Застраховка', INSPECTION: 'Технически преглед', VIGNETTE: 'Винетка', TAX: 'Данък' },
  vignetteSorts: {
    DAY: 'Ден',
    WEEKEND: 'Уикенд',
    WEEK: 'Седмица',
    MONTH: 'Месец',
    QUARTER: 'Тримесечие',
    YEAR: 'Година',
  },
  inspectionResults: { PASSED: 'Минал', FAILED: 'Не е минал', NOT_YET_INSPECTED: 'Нова кола, без преглед' },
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
    choose: 'Изберете вида на документа.',
    add: 'Добави документа',
    adding: 'Документът се добавя',
  },
  editPaper: {
    title: 'Промени документ',
    titles: {
      INSURANCE: 'Промени застраховката',
      INSPECTION: 'Промени прегледа',
      VIGNETTE: 'Промени винетката',
      TAX: 'Промени данъка',
    },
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
    more: 'Още',
    waiting: 'Изчислява се',
    first: 'Първи ден',
    firstMissing: 'Изберете първия ден.',
    last: 'Последен ден',
    lastHint: 'Последният ден за плащане',
    lastMissing: 'Изберете последния ден.',
    lastTooEarly: (first) => `Изберете ${first} или по-късен ден.`,
    yearWrong: 'Напишете година от 1900 до 9999.',
    price: 'Цена в евро',
    priceHint: 'Например 250,00',
    priceWrong: 'Напишете сума от 0 до 100 000, например 250,00.',
    note: 'Бележка',
    noteHint: 'Например къде е купен',
    noteTooLong: 'Напишете най-много 200 знака.',
    sort: 'Срок',
    sortMissing: 'Изберете за колко време е винетката.',
    hour: 'Час',
    hourHint: 'Празно: от полунощ',
    weekend: (friday) => `Уикенд винетката започва в петък: тази на ${friday}`,
    vignetteAsked: 'Изчисляват се дните и цената',
    vignetteNotProposed:
      'Последният ден и цената не можаха да се изчислят. Напишете ги както са на винетката и проверете първия ден.',
    vignetteNotCompared:
      'Не можахме да проверим дали последният ден и цената отговарят на промяната. Те са, както бяха запазени: проверете ги.',
    result: 'Резултат',
    resultMissing: 'Изберете резултата от прегледа.',
    inspected: 'Ден на прегледа',
    registered: 'Първа регистрация на',
    dayMissing: 'Изберете деня.',
    next: 'Следващ преглед до',
    nextMissing: 'Изберете до кога е следващият преглед.',
    nextHint: 'Важи денят от протокола за прегледа.',
    nextHintWithoutYear: 'Добавете годината на колата и предложението ще е по-добро.',
    nextHintNewCar: 'Първият преглед е до три години след първата регистрация.',
    inspectionAsked: 'Изчислява се денят на следващия преглед',
    inspectionNotProposed: 'Денят на следващия преглед не можа да се изчисли. Напишете го сами.',
    inspectionNotCompared:
      'Не можахме да проверим дали денят на следващия преглед отговаря на промяната. Той е, както беше запазен: проверете го.',
    inspectionNoteHint: 'Например какво трябва да се поправи',
    station: 'Пункт',
    stationHint: 'Къде е направен прегледът',
    stationTooLong: 'Напишете най-много 80 знака.',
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
