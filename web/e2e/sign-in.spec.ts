import { expect, type Page } from '@playwright/test';
import { looksRight, test } from './pages';

const NOT_INVITED = 'This account is not invited.';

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
  await page.evaluate(() => sessionStorage.setItem('was-signed-in', 'yes'));
  await page.goto('/app/signed-in?error=access_denied');
  await expect(page.getByText(NOT_INVITED)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(left).toEqual([]);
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
