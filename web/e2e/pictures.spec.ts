import { expect } from '@playwright/test';
import { signIn, test } from './pages';

/** The pictures a person or the designer looks at: npm run pictures, then test-results/pictures */
test.skip(!process.env['PICTURES'], 'only when asked for');

test('pictures of every page', async ({ page }, info) => {
  const take = (name: string) =>
    page.screenshot({ path: `test-results/pictures/${name}-${info.project.name}.png`, animations: 'disabled' });
  await page.goto('/app/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await take('welcome');
  await page.goto('/app/signed-in?error=access_denied');
  await expect(page.getByRole('button', { name: 'Choose another account' })).toBeVisible();
  await take('refused');
  await signIn(page, 'Anna');
  await expect(page.getByText('20 orders')).toBeVisible();
  await take('orders');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('orders-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('link', { name: 'New order' }).click();
  await page.getByLabel('Product number').fill('tea');
  await page.getByRole('button', { name: 'Place the order' }).click();
  await take('new-order');
  await page.getByLabel('Product number').fill('POT-0001');
  await page.getByRole('button', { name: 'Place the order' }).click();
  await page.getByRole('button', { name: 'Cancel the order' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await take('cancel');
});

test('a picture of the sign-in while it is being opened', async ({ page }, info) => {
  await page.route('**/.well-known/openid-configuration', () => undefined); // never answered
  await page.goto('/app/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Opening the sign-in')).toBeVisible();
  await page.screenshot({ path: `test-results/pictures/opening-${info.project.name}.png`, animations: 'disabled' });
});
