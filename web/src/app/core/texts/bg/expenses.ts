import type { Same } from '../same';
import type * as en from '../en/expenses';

export const texts: Same<typeof en.texts> = {
  expenseKinds: {
    MAINTENANCE: 'Обслужване',
    REPAIR: 'Ремонт',
    TYRES: 'Гуми',
    PARKING: 'Паркиране',
    TOLL: 'Пътна такса',
    WASH: 'Автомивка',
    FINE: 'Глоба',
    OTHER: 'Друго',
  },
  expenses: {
    title: 'Разходи и сервизна история',
    note: 'Запиши разход',
    back: 'Обратно към разходите',
    shows: 'Какво се показва',
    all: { name: 'Всички', loading: 'Разходите се зареждат' },
    history: { name: 'Сервизна история', loading: 'Сервизната история се зарежда' },
    empty: {
      all: 'Още няма разходи. Запишете следващия: ремонт, паркиране или глоба.',
      history: 'Тук още няма нищо. Запишете обслужване, ремонт или гуми и те ще станат сервизната история на колата.',
    },
    emptyArchived: { all: 'Тази кола няма разходи.', history: 'Тази кола няма сервизна история.' },
    last: {
      title: 'Последни разходи',
      loading: 'Последните разходи се зареждат',
      empty: 'Още няма записани разходи',
    },
    expense: 'Разход',
    day: 'Ден',
    workshop: 'Сервиз',
    kilometres: 'Километри',
    price: 'Цена',
    sum: (price) => `Общо: ${price}`,
    notAll: 'Още не се вижда целият',
    shown: (count) => (count === 1 ? '1 разход' : `${count} разхода`),
    more: 'Покажи още',
    added: 'Разходът е записан.',
    changed: 'Промените са запазени.',
    deleted: 'Разходът е изтрит.',
  },
  newExpense: { title: 'Запиши разход', add: 'Запиши разхода', adding: 'Разходът се записва' },
  editExpense: {
    title: 'Промени разход',
    loading: 'Разходът се зарежда',
    delete: 'Изтрий разхода',
    deleteTitle: 'Да бъде ли изтрит разходът?',
    deleteText: (title, day, price) => `${title}, ${day}, ${price}. Изтрива се завинаги и не може да се върне.`,
  },
  expenseForm: {
    kindMissing: 'Изберете вида на разхода.',
    title: 'За какво е',
    titleHint: 'Например масло и филтри',
    titleMissing: 'Напишете за какво е.',
    titleTooLong: 'Напишете най-много 100 знака.',
    workshopHint: 'Кой го направи',
    workshopTooLong: 'Напишете най-много 80 знака.',
    priceHint: 'Например 180,00',
    priceWrong: 'Напишете колко платихте, от 0 до 1\u00a0000\u00a0000, например 180,00.',
    noteHint: 'Например какво да се провери следващия път',
    noteTooLong: 'Напишете най-много 1000 знака.',
  },
};

export const codes: Same<typeof en.codes> = {
  EXPENSE_NOT_FOUND: 'Няма такъв разход.',
};
