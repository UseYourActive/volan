export const texts = {
  name: 'English',
  doesNotStart: 'The page cannot start. Please load it again in a few minutes.',
  starting: 'The page is loading',
  /** The name of a field that may stay empty. */
  optional: (field: string) => `${field} (optional)`,
  app: {
    name: 'Volan',
    skip: 'Skip to the content',
    menu: 'Main menu',
    language: 'Language',
    account: 'Account',
    signIn: 'Sign in',
    signInWith: { google: 'Sign in with Google' },
    chooseAnother: 'Choose another account',
    openingSignIn: 'Opening the sign-in',
    signOut: 'Sign out',
    onlyInvited: 'Volan is for invited people.',
    signInRefused:
      'This account is not invited. Choose another account, or ask the person who runs Volan to invite you.',
    signInEnded: 'You were not signed in. You can choose another account and try again.',
    signInFailed: 'Signing in did not work. Please try it again.',
    signInExpired: 'You were signed out because the time was over. Sign in to go on.',
    notFound: 'There is no such page',
    toCars: 'To your cars',
  },
};

export const problem = {
  again: 'Try again',
  number: 'Number of the request',
};

/** What a person reads for a code of the contract. */
export const codes = {
  UNKNOWN: 'That did not work. Please try it again later.',
  NO_CONNECTION: 'The server does not answer. Check your connection and try again.',
  NOT_SIGNED_IN: 'You are no longer signed in. Sign in and try again.',
  NOT_ALLOWED: 'You may not do this.',
  INVALID_REQUEST: 'Something in the form is not right. Please check it.',
  TOO_MANY_REQUESTS: 'That was too fast. Wait a minute and try again.',
  SYSTEM_UNAVAILABLE: 'The service is not available right now. Please try again in a few minutes.',
  IDEMPOTENCY_KEY_REUSED: 'This was already sent with other details. Look whether it is there before you add it again.',
};
