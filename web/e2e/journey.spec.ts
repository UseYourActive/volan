import { expect } from '@playwright/test';
import { signIn, test } from './pages';

/** The only test that also runs against the real services, through the gateway. */
test('from signing in to a cancelled order @project', async ({ page }) => {
  await signIn(page, 'Ben');

  await page.getByRole('link', { name: 'New order' }).click();
  await page.getByLabel('Product number').fill('TEA-0001');
  await page.getByLabel('Quantity').fill('2');
  await page.getByRole('button', { name: 'Place the order' }).click();

  await expect(page.getByRole('heading', { name: 'Order', exact: true })).toBeVisible();
  await expect(page.getByText('€9.98')).toBeVisible();
  await expect(page.getByText('Placed', { exact: true })).toBeVisible();
  const address = page.url();

  await page.getByRole('button', { name: 'Cancel the order' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel the order' }).click();
  await expect(page.getByText('The order is cancelled.')).toBeVisible();

  // A reload loses the token on purpose; the sign-in still knows the person and brings them back to the same page
  await page.reload();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  expect(page.url()).toBe(address);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});
