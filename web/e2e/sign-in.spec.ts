import { expect, type Page } from '@playwright/test';
import { looksRight, signIn, test } from './pages';

const NOT_INVITED = 'This account is not invited.';
const FAILED = 'Signing in did not work.';
const ENDED = 'You were not signed in. You can choose another account and try again.';

/** The settings of an environment whose sign-in leads to Google. */
async function withGoogle(page: Page): Promise<void> {
  await page.route('**/app/config.json', async (route) => {
    const answer = await route.fetch();
    const { signIn } = (await answer.json()) as { signIn: object };
    await route.fulfill({ response: answer, json: { signIn: { ...signIn, provider: 'google' } } });
  });
}

/** Presses the button with the keyboard alone, and gives the address that the browser is sent to. */
async function leavesWith(page: Page, button: string): Promise<URLSearchParams> {
  const asked = page.waitForRequest('**/authorize?*');
  const target = page.getByRole('button', { name: button, exact: true });
  await expect(target).toBeVisible();
  for (let i = 0; i < 10 && !(await target.evaluate((b) => b === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(target).toBeFocused();
  await page.keyboard.press('Enter');
  return new URL((await asked).url()).searchParams;
}

test('with a provider the sign-in leads straight there', async ({ page }) => {
  await withGoogle(page);
  await page.goto('/app/');
  await expect(page.getByText('Volan is for invited people.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await looksRight(page);
  expect((await leavesWith(page, 'Sign in with Google')).get('kc_idp_hint')).toBe('google');
});

test('without a provider the sign-in is asked as before', async ({ page }) => {
  await page.goto('/app/');
  const asked = await leavesWith(page, 'Sign in');
  expect(asked.has('kc_idp_hint')).toBe(false);
  expect(asked.has('prompt')).toBe(false);
});

test('somebody who is not invited reads why, and can choose another account', async ({ page }) => {
  await withGoogle(page);
  // The sign-in answers as Keycloak does for an account that is not invited
  await page.route('**/authorize?*', (route) => {
    const asked = new URL(route.request().url()).searchParams;
    const back = new URL(asked.get('redirect_uri') ?? '');
    back.search = new URLSearchParams({ error: 'access_denied', state: asked.get('state') ?? '' }).toString();
    return route.fulfill({ status: 302, headers: { location: back.href } });
  });
  await page.goto('/app/');
  await leavesWith(page, 'Sign in with Google');
  await expect(page.getByText(NOT_INVITED)).toBeVisible();
  await expect(page).toHaveURL(/\/app\/(orders)?$/);
  await looksRight(page);

  const asked = await leavesWith(page, 'Choose another account');
  expect(asked.get('prompt')).toBe('select_account');
  expect(asked.get('kc_idp_hint')).toBe('google');
  await expect(page.getByText(NOT_INVITED)).toBeVisible();
});

test('after a refusal a reload stays on the page', async ({ page }) => {
  const left: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/authorize')) left.push(request.url());
  });
  await page.goto('/app/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible(); // a page that still starts would leave by itself
  await page.evaluate(() => sessionStorage.setItem('was-signed-in', 'yes'));
  await page.goto('/app/signed-in?error=access_denied');
  await expect(page.getByText(NOT_INVITED)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(left).toEqual([]);
});

test('somebody who comes back from a page of Keycloak can choose another account', async ({ page }) => {
  const left: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/authorize')) left.push(request.url());
  });
  await withGoogle(page);
  await page.goto('/app/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible(); // a page that still starts would leave by itself
  await page.evaluate(() => sessionStorage.setItem('was-signed-in', 'yes'));
  await page.goto('/app/signed-in?error=sign_in_ended');
  await expect(page.getByText(ENDED)).toBeVisible();
  await expect(page.getByText(NOT_INVITED)).toBeHidden();
  await expect(page.getByText(FAILED)).toBeHidden();
  await expect(page.getByRole('main').getByRole('button')).toHaveText(['Choose another account']);
  await expect(page).toHaveURL(/\/app\/(orders)?$/);
  await looksRight(page);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await expect(page).toHaveURL(/\/app\/(orders)?$/);
  expect(left).toEqual([]);

  await page.goto('/app/signed-in?error=sign_in_ended');
  const asked = await leavesWith(page, 'Choose another account');
  expect(asked.get('prompt')).toBe('select_account');
  expect(asked.get('kc_idp_hint')).toBe('google');
  expect(asked.get('ui_locales')).toBe('en');
});

test('the way back from Keycloak is told in Bulgarian too, and Keycloak is asked in Bulgarian', async ({ page }) => {
  await page.goto('/app/signed-in?error=sign_in_ended');
  await page.getByLabel('Language').selectOption('Български');
  await expect(page.getByText('Не влязохте във Volan.')).toBeVisible();
  await looksRight(page);
  expect((await leavesWith(page, 'Избери друг профил')).get('ui_locales')).toBe('bg');
});

test('any other error at the return keeps its text', async ({ page }) => {
  await page.goto('/app/signed-in?error=server_error');
  await expect(page.getByText('Signing in did not work. Please try it again.')).toBeVisible();
  await expect(page.getByText(NOT_INVITED)).toBeHidden();
  await looksRight(page);
});

test('the refusal is told in Bulgarian too', async ({ page }) => {
  await page.goto('/app/signed-in?error=access_denied');
  await page.getByLabel('Language').selectOption('Български');
  await expect(page.getByText('Този профил не е поканен.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Избери друг профил' })).toBeVisible();
  await looksRight(page);
});

/** Holds the answer back until the test lets it go, so that nothing depends on the speed of the computer. */
async function held(page: Page, address: string): Promise<() => void> {
  let letGo: () => void = () => undefined;
  const wait = new Promise<void>((done) => (letGo = done));
  await page.route(address, async (route) => {
    await wait;
    await route.continue();
  });
  return letGo;
}

test('a reload while the sign-in is down says so, and works again later', async ({ page, allowed }) => {
  allowed.push(/Failed to load resource/);
  await signIn(page, 'Anna');
  await expect(page.getByText('20 orders')).toBeVisible();
  await page.route('http://127.0.0.1:4202/**', (route) => route.abort());
  await page.reload();
  await expect(page.getByText('Signing in did not work. Please try it again.')).toBeVisible();
  await looksRight(page);
  await page.unroute('http://127.0.0.1:4202/**');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('20 orders')).toBeVisible();
});

test('a slow sign-in says that it is being opened', async ({ page }) => {
  const letGo = await held(page, '**/.well-known/openid-configuration');
  await page.goto('/app/');
  const button = page.getByRole('button', { name: 'Sign in' });
  const before = await button.boundingBox();
  await button.press('Enter');
  await expect(page.getByText('Opening the sign-in')).toBeVisible();
  await expect(button).toBeDisabled();
  await expect(button).toBeFocused();
  expect(await button.boundingBox()).toEqual(before);
  await looksRight(page);
  letGo();
  await expect(page.getByRole('link', { name: 'Anna' })).toBeVisible();
});

test('a slow start says that the page is loading, in the chosen language', async ({ page }) => {
  await page.goto('/app/');
  await page.getByLabel('Language').selectOption('Български');
  const letGo = await held(page, '**/app/config.json');
  await page.reload();
  await expect(page.getByText('Страницата се зарежда')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
  letGo();
  await expect(page.getByRole('button', { name: 'Вход' })).toBeVisible();
  await expect(page.getByText('Страницата се зарежда')).toBeHidden();
});

test('a start that fails says so in the chosen language', async ({ page, allowed }) => {
  allowed.push(/config\.json: 503/, /Failed to load resource/);
  await page.goto('/app/');
  await page.getByLabel('Language').selectOption('Български');
  await page.route('**/app/config.json', (route) => route.fulfill({ status: 503 }));
  await page.reload();
  await expect(page.getByText('Страницата не може да се зареди.')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
});

test('a sentence of the welcome page is not wider than one can read', async ({ page }) => {
  await page.goto('/app/signed-in?error=access_denied');
  const box = await page.getByText(NOT_INVITED).boundingBox();
  expect(box?.width).toBeLessThanOrEqual(640);
});
