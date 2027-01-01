import type { Same } from '../same';
import type * as en from '../en/cars';

export const texts: Same<typeof en.texts> = {
  cars: {
    title: 'Вашите коли',
    loading: 'Колите се зареждат',
    empty: 'Няма коли в списъка ви. Добавете кола.',
    create: 'Добави кола',
    more: 'Покажи още',
    shown: (count) => (count === 1 ? '1 кола' : `${count} коли`),
    name: 'Име',
    plate: 'Регистрационен номер',
    noPlate: 'Без номер',
    added: (name) => `Колата „${name}“ е добавена.`,
  },
  archivedCars: { title: 'Архивирани коли', empty: 'Нямате архивирани коли.' },
  newCar: { title: 'Добави кола', add: 'Добави колата', adding: 'Колата се добавя' },
  carForm: {
    name: 'Име',
    nameHint: 'Както я наричате, например Семейната кола',
    nameMissing: 'Напишете име на колата.',
    nameTooLong: 'Напишете по-кратко име, най-много 60 знака.',
    plate: 'Регистрационен номер',
    plateHint: 'Например СВ 1234 АВ',
    plateTooLong: 'Напишете най-много 12 знака.',
    make: 'Марка',
    makeHint: 'Например Toyota',
    model: 'Модел',
    modelHint: 'Например Corolla',
    wordTooLong: 'Напишете най-много 40 знака.',
    year: 'Година',
    yearHint: 'Например 2015',
    yearWrong: (first, last) => `Напишете година от ${first} до ${last}.`,
    fuel: 'Гориво',
    noFuel: 'Не е посочено',
  },
  fuels: { PETROL: 'Бензин', DIESEL: 'Дизел', LPG: 'Газ (LPG)', CNG: 'Метан (CNG)', ELECTRIC: 'Ток' },
  car: {
    title: 'Кола',
    loading: 'Колата се зарежда',
    back: 'Всички коли',
    onlyName: 'Засега е известно само името. Изберете „Промени колата“, за да добавите останалото.',
    saved: 'Промените са запазени.',
    archivedAt: (date) => `Архивирана на ${date}. Върнете я, за да я промените.`,
    archive: 'Архивирай колата',
    archiveTitle: 'Да бъде ли архивирана колата?',
    archiveText:
      'Тя ще излезе от списъка ви и няма да може да се променя. Всичко за нея се пази и можете да я върнете по всяко време.',
    keep: 'Остави я в списъка',
    archived: 'Колата е архивирана. Ще я намерите в „Архивирани коли“.',
    restore: 'Върни колата',
    restored: 'Колата отново е в списъка ви.',
    paperAdded: 'Документът е добавен.',
    paperDeleted: 'Документът е изтрит.',
  },
  editCar: {
    title: 'Промени колата',
    back: 'Обратно към колата',
    save: 'Запази промените',
    saving: 'Промените се запазват',
  },
};

export const codes: Same<typeof en.codes> = {
  CAR_ARCHIVED: 'Тази кола е архивирана. Върнете я, за да я промените.',
  CAR_NOT_FOUND: 'Няма такава кола.',
};
