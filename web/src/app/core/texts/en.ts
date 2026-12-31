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
    pleaseSignIn: 'Sign in to see and place orders.',
    onlyInvited: 'Volan is for invited people.',
    signInRefused:
      'This account is not invited. Choose another account, or ask the person who runs Volan to invite you.',
    signInFailed: 'Signing in did not work. Please try it again.',
    signInExpired: 'You were signed out because the time was over. Sign in to go on.',
    notFound: 'There is no such page',
    toOrders: 'To your orders',
  },
  cars: {
    title: 'Your cars',
    loading: 'Loading your cars',
    empty: 'You have no cars yet. Add your first one.',
    create: 'Add a car',
    more: 'Show more',
    shown: (count: number) => (count === 1 ? '1 car' : `${count} cars`),
    name: 'Name',
    plate: 'Number plate',
    noPlate: 'No plate',
    added: (name: string) => `The car "${name}" was added.`,
  },
  newCar: {
    title: 'Add a car',
    name: 'Name',
    nameHint: 'What you call it, such as Family car',
    nameMissing: 'Write a name for the car.',
    nameTooLong: 'Write a shorter name, at most 60 characters.',
    plate: 'Number plate',
    plateHint: 'Such as TEST 001. You can leave it empty.',
    plateTooLong: 'Write at most 12 characters.',
    add: 'Add the car',
    adding: 'Adding the car',
  },
  orders: {
    title: 'Your orders',
    loading: 'Loading your orders',
    empty: 'You have no orders yet. Place your first one.',
    create: 'New order',
    more: 'Show more',
    shown: (count: number) => (count === 1 ? '1 order' : `${count} orders`),
    placedAt: 'Placed on',
    total: 'Total',
    status: 'Status',
    open: (date: string) => `Open the order of ${date}`,
    statuses: { PLACED: 'Placed', SHIPPED: 'Shipped', CANCELLED: 'Cancelled' },
  },
  order: {
    title: 'Order',
    loading: 'Loading the order',
    product: 'Product',
    quantity: 'Quantity',
    price: 'Price each',
    back: 'All orders',
    cancel: 'Cancel the order',
    cancelTitle: 'Cancel this order?',
    cancelText: 'It will not be sent to you. This cannot be undone.',
    keep: 'Keep it',
    cancelled: 'The order is cancelled.',
  },
  newOrder: {
    title: 'New order',
    product: 'Product number',
    productHint: 'Three letters and four digits, such as TEA-0001',
    productWrong: 'Write three capital letters, a dash and four digits.',
    quantity: 'Quantity',
    quantityWrong: 'A whole number from 1 to 99.',
    add: 'Add a product',
    remove: (line: number) => `Remove product ${line}`,
    place: 'Place the order',
    placing: 'Placing the order',
    line: (line: number) => `Product ${line}`,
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
      ORDER_NOT_FOUND: 'This order does not exist.',
      UNKNOWN_PRODUCT: 'One of these products is not sold.',
      ORDER_TOO_LARGE: 'The order is above the highest amount. Remove something.',
      ORDER_STATE_CONFLICT: 'The order is already on its way and cannot be cancelled.',
      CANCELLATION_SWITCHED_OFF: 'Orders cannot be cancelled at the moment. Please try again later.',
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
