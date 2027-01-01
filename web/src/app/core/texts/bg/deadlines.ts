import type { Same } from '../same';
import type * as en from '../en/deadlines';

export const texts: Same<typeof en.texts> = {
  deadlines: {
    title: 'Какво изтича първо',
    menu: 'Срокове',
    loading: 'Сроковете се зареждат',
    noCars: 'Няма коли в списъка ви. Добавете кола и документите ѝ и тук ще виждате какво изтича първо.',
    noPapers: 'Още няма документи. Отворете кола и добавете този, който е у вас.',
    nothingDue: 'Нищо не изтича и няма дължима вноска.',
    nothingSoon: 'Нищо не изтича в следващите 30 дни.',
    ends: 'Изтича',
    of: (kind, car) => `${kind}, ${car}`,
    missing: 'Липсващи документи',
    notAdded: (kinds) => `${kinds.length === 1 ? 'Още не е добавено' : 'Още не са добавени'}: ${kinds.join(', ')}`,
    nothingMissing: 'Нищо не липсва',
    number: (days) => {
      if (days === 0) return 'Днес';
      return Math.abs(days) === 1 ? '1 ден' : `${Math.abs(days)} дни`;
    },
    until: {
      INSURANCE: 'до края на застраховката',
      INSPECTION: 'до края на техническия преглед',
      VIGNETTE: 'до края на винетката',
      TAX: 'до последния ден за плащане на данъка',
    },
    lastDay: {
      INSURANCE: 'е последният ден на застраховката',
      INSPECTION: 'е последният ден на техническия преглед',
      VIGNETTE: 'е последният ден на винетката',
      TAX: 'е последният ден за плащане на данъка',
    },
    since: {
      INSURANCE: 'откакто изтече застраховката',
      INSPECTION: 'откакто изтече техническият преглед',
      VIGNETTE: 'откакто изтече винетката',
      TAX: 'откакто изтече срокът за плащане на данъка',
    },
    ended: (days) => (days === 1 ? 'Изтече вчера' : `Изтече преди ${days} дни`),
    soon: (days) => {
      if (days === 0) return 'Скоро, днес';
      return days === 1 ? 'Скоро, утре' : `Скоро, след ${days} дни`;
    },
    later: (days) => `След ${days} дни`,
    payment: {
      due: 'Дължима вноска',
      overdue: (days) => (days === 1 ? 'Просрочена от вчера' : `Просрочена от ${days} дни`),
      until: {
        INSURANCE: 'до срока за вноска по застраховката',
        TAX: 'до срока за вноска от данъка',
      },
      lastDay: {
        INSURANCE: 'е срокът за вноска по застраховката',
        TAX: 'е срокът за вноска от данъка',
      },
      since: {
        INSURANCE: 'откакто изтече срокът за вноска по застраховката',
        TAX: 'откакто изтече срокът за вноска от данъка',
      },
    },
  },
  reminders: {
    title: 'Напомняния',
    loading: 'Напомнянията се зареждат',
    failed: 'Напомнянията не можаха да се заредят. Възможно е да има такива, които не виждате тук.',
    open: (count) => (count === 1 ? '1 напомняне' : `${count} напомняния`),
    shown: (shown, all) => `${shown} от ${all} напомняния`,
    more: 'Покажи още напомняния',
    button: (does, reminder) => `${does}: ${reminder}`,
    seen: 'Видяно',
    isSeen: (reminder) => `Отбелязано като видяно: ${reminder}`,
    isPaid: (reminder) => `Отбелязано като платено: ${reminder}`,
  },
};

export const codes: Same<typeof en.codes> = {
  REMINDER_NOT_FOUND: 'Това напомняне вече не съществува.',
};
