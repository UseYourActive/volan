/** Every text a person can read. The other languages have the same keys, or the build fails. */
export const en = {
  name: 'English',
  doesNotStart: 'The page cannot start. Please load it again in a few minutes.',
  starting: 'The page is loading',
  app: {
    name: 'volan',
    skip: 'To the content',
    menu: 'Main menu',
    language: 'Language',
    signIn: 'Sign in',
    signInWith: { google: 'Sign in with Google' },
    chooseAnother: 'Choose another account',
    openingSignIn: 'Opening the sign-in',
    signOut: 'Sign out',
    welcome: 'Welcome',
    pleaseSignIn: 'Sign in to see your cars.',
    onlyInvited: 'Volan is for invited people.',
    signInRefused:
      'This account is not invited. Choose another account, or ask the person who runs Volan to invite you.',
    signInEnded: 'You were not signed in. You can choose another account and try again.',
    signInFailed: 'Signing in did not work. Please try it again.',
    signInExpired: 'You were signed out because the time was over. Sign in to go on.',
    notFound: 'There is no such page',
    toCars: 'To your cars',
  },
  homeScreen: {
    title: 'Put Volan on the home screen',
    intro: 'On an iPhone, Volan then opens like an app, without the bar of the browser:',
    steps: [
      'Open this page in Safari.',
      'Tap the share button, a square with an arrow up. If you do not see it, tap the three dots first.',
      'Choose "Add to Home Screen". It may be further down in the list.',
      'If you see "Open as Web App", leave it on. Then tap "Add".',
    ],
  },
  cars: {
    title: 'Your cars',
    loading: 'Loading your cars',
    empty: 'There is no car in your list. Add one.',
    create: 'Add a car',
    more: 'Show more',
    shown: (count: number) => (count === 1 ? '1 car' : `${count} cars`),
    name: 'Name',
    plate: 'Number plate',
    noPlate: 'No plate',
    added: (name: string) => `The car "${name}" was added.`,
  },
  archivedCars: { title: 'Archived cars', empty: 'You have no archived cars.' },
  newCar: { title: 'Add a car', add: 'Add the car', adding: 'Adding the car' },
  carForm: {
    name: 'Name',
    nameHint: 'What you call it, such as Family car',
    nameMissing: 'Write a name for the car.',
    nameTooLong: 'Write a shorter name, at most 60 characters.',
    plate: 'Number plate',
    plateHint: 'Such as TEST 001. You can leave it empty.',
    plateTooLong: 'Write at most 12 characters.',
    make: 'Make',
    makeHint: 'Such as Toyota',
    model: 'Model',
    modelHint: 'Such as Corolla',
    wordTooLong: 'Write at most 40 characters.',
    year: 'Year',
    yearHint: 'Such as 2015',
    yearWrong: (first: number, last: number) => `Write a year from ${first} to ${last}.`,
    fuel: 'Fuel',
    noFuel: 'Not given',
  },
  draft: {
    kept: 'We kept what you typed. Check it and save.',
    discard: 'Discard what you typed',
    discardTitle: 'Discard what you typed?',
    discardText: 'Every field of this form is emptied. You cannot get it back.',
    keep: 'Keep it',
    discarded: 'What you typed was discarded.',
  },
  fuels: { PETROL: 'Petrol', DIESEL: 'Diesel', LPG: 'LPG', CNG: 'CNG', ELECTRIC: 'Electric' },
  car: {
    title: 'Car',
    loading: 'Loading the car',
    back: 'All cars',
    onlyName: 'Only the name is known so far. Choose "Change the car" to add the rest.',
    saved: 'The changes are saved.',
    archivedAt: (date: string) => `Archived on ${date}. Bring it back to change it.`,
    archive: 'Archive the car',
    archiveTitle: 'Archive this car?',
    archiveText:
      'It leaves your list and can no longer be changed. Everything about it is kept, and you can bring it back at any time.',
    keep: 'Keep it in the list',
    archived: 'The car is archived. You find it under "Archived cars".',
    restore: 'Bring back',
    restored: 'The car is back in your list.',
  },
  editCar: {
    title: 'Change the car',
    back: 'Back to the car',
    save: 'Save the changes',
    saving: 'Saving the changes',
  },
  problem: {
    again: 'Try again',
    number: 'Number of the request',
    /** By the code of the contract. A code that is not here gets the first text. */
    codes: {
      UNKNOWN: 'That did not work. Please try it again later.',
      NO_CONNECTION: 'The server does not answer. Check your connection and try again.',
      NOT_SIGNED_IN: 'You are no longer signed in. Sign in and try again.',
      NOT_ALLOWED: 'You may not do this.',
      INVALID_REQUEST: 'Something in the form is not right. Please check it.',
      TOO_MANY_REQUESTS: 'That was too fast. Wait a minute and try again.',
      SYSTEM_UNAVAILABLE: 'The service is not available right now. Please try again in a few minutes.',
      IDEMPOTENCY_KEY_REUSED:
        'This car was already sent with other details. Look at your cars before you add it again.',
      CAR_ARCHIVED: 'This car is archived. Bring it back to change it.',
      CAR_NOT_FOUND: 'This car does not exist.',
    },
  },
};

type Same<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends (...args: infer A) => string
      ? (...args: A) => string
      : Same<T[K]>;
};
export type Texts = Same<typeof en>;
export type ProblemCode = keyof Texts['problem']['codes'];
