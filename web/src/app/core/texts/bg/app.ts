import type { Same } from '../same';
import type * as en from '../en/app';

export const texts: Same<typeof en.texts> = {
  name: 'Български',
  doesNotStart: 'Страницата не може да се зареди. Моля, опитайте отново след няколко минути.',
  starting: 'Страницата се зарежда',
  optional: (field) => `${field} (по желание)`,
  app: {
    name: 'Volan',
    skip: 'Към съдържанието',
    menu: 'Главно меню',
    language: 'Език',
    account: 'Профил',
    signIn: 'Вход',
    signInWith: { google: 'Вход с Google' },
    chooseAnother: 'Избери друг профил',
    openingSignIn: 'Отваря се страницата за вход',
    signOut: 'Изход',
    onlyInvited: 'Volan е за поканени хора.',
    signInRefused:
      'Този профил не е поканен. Изберете друг профил или помолете човека, който поддържа Volan, да ви покани.',
    signInEnded: 'Не влязохте във Volan. Можете да изберете друг профил и да опитате отново.',
    signInFailed: 'Входът не беше успешен. Моля, опитайте отново.',
    signInExpired: 'Времето изтече и излязохте от профила си. Влезте, за да продължите.',
    notFound: 'Няма такава страница',
    toCars: 'Към колите ви',
  },
};

export const problem: Same<typeof en.problem> = {
  again: 'Опитай отново',
  number: 'Номер на заявката',
};

export const codes: Same<typeof en.codes> = {
  UNKNOWN: 'Това не беше успешно. Моля, опитайте отново по-късно.',
  NO_CONNECTION: 'Сървърът не отговаря. Проверете връзката си и опитайте отново.',
  NOT_SIGNED_IN: 'Вече не сте влезли в профила си. Влезте и опитайте отново.',
  NOT_ALLOWED: 'Нямате право на това действие.',
  INVALID_REQUEST: 'Нещо във формата не е вярно. Моля, проверете я.',
  TOO_MANY_REQUESTS: 'Твърде много заявки. Изчакайте минута и опитайте отново.',
  SYSTEM_UNAVAILABLE: 'Услугата не е достъпна в момента. Моля, опитайте след няколко минути.',
  IDEMPOTENCY_KEY_REUSED: 'Това вече е изпратено с други данни. Проверете дали го има, преди да го добавите отново.',
};
