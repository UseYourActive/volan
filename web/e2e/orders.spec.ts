import { expect } from '@playwright/test';
import { looksRight, signIn, test } from './pages';

const CALLS = '**/orders/v1/orders**';
/** A browser reports every refused answer, and these tests ask for them. */
const REFUSED = /Failed to load resource/;

test('a long list comes in pages, and each order opens', async ({ page }) => {
  await signIn(page, 'Anna');
  await expect(page.getByText('20 orders')).toBeVisible();
  await looksRight(page);

  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('40 orders')).toBeVisible();

  await page
    .getByRole('link', { name: /^Open the order of/ })
    .first()
    .click();
  await expect(page.getByRole('table')).toBeVisible();
  await looksRight(page);
});

test('somebody without orders reads what to do', async ({ page }) => {
  await signIn(page, 'Sam');
  await expect(page.getByText('You have no orders yet. Place your first one.')).toBeVisible();
  await looksRight(page);
});

test('while the answer is coming the page says so, and never that there is nothing', async ({ page }) => {
  let answer = (): void => undefined;
  const asked = new Promise<void>((done) => (answer = done));
  await page.route(CALLS, async (route) => {
    await asked;
    await route.continue();
  });
  await signIn(page, 'Anna');
  await expect(page.getByRole('progressbar', { name: 'Loading your orders' })).toBeVisible();
  await expect(page.getByText('You have no orders yet')).toBeHidden();
  await looksRight(page);
  answer();
  await expect(page.getByText('20 orders')).toBeVisible();
});

test('a failure is told in our words, with the number for help, and can be repeated', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await page.route(CALLS, (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: '{"title":"Down","status":503,"code":"SYSTEM_UNAVAILABLE","detail":"java.net.ConnectException","requestId":"complaint-4711"}',
    }),
  );
  await signIn(page, 'Anna');
  const problem = page.getByRole('alert');
  await expect(problem).toContainText('The service is not available right now.');
  await expect(problem).toContainText('complaint-4711');
  await expect(problem).not.toContainText('java');
  await looksRight(page);

  await page.unroute(CALLS);
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('20 orders')).toBeVisible();
});

test('a wrong form is explained at the field, before anything is sent', async ({ page }) => {
  await signIn(page, 'Ben', 'orders/new');
  await page.getByLabel('Product number').fill('tea');
  await page.getByLabel('Quantity').fill('100');
  await page.getByRole('button', { name: 'Place the order' }).click();
  await expect(page.getByText('Write three capital letters, a dash and four digits.')).toBeVisible();
  await expect(page.getByText('A whole number from 1 to 99.')).toBeVisible();
  await looksRight(page);
});

test('an unknown product is told in our words, and the form keeps what was typed', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await signIn(page, 'Ben', 'orders/new');
  await page.getByLabel('Product number').fill('XXX-0001');
  await page.getByRole('button', { name: 'Place the order' }).click();
  await expect(page.getByRole('alert')).toContainText('One of these products is not sold.');
  await expect(page.getByLabel('Product number')).toHaveValue('XXX-0001');
});

test('an answer that got lost does not make a second order', async ({ page, allowed }) => {
  allowed.push(/ERR_FAILED/);
  await signIn(page, 'Ben', 'orders/new');
  const keys: (string | undefined)[] = [];
  await page.route(CALLS, async (route) => {
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length > 1) return route.continue();
    await route.fetch(); // it arrives there, but its answer does not come back
    return route.abort();
  });
  await page.getByLabel('Product number').fill('CUP-0001');
  await page.getByRole('button', { name: 'Place the order' }).click();
  await expect(page.getByRole('alert')).toContainText('The server does not answer.');
  await page.getByRole('button', { name: 'Place the order' }).click();
  await expect(page.getByRole('heading', { name: 'Order', exact: true })).toBeVisible();
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
});

test('everything works with the keyboard', async ({ page }) => {
  await signIn(page, 'Ben', 'orders/new');
  await page.getByLabel('Product number').focus();
  await page.keyboard.type('TIN-0001');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('3');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Order', exact: true })).toBeVisible();
  // The focus went along, so a screen reader reads the new page
  await expect(page.getByRole('main')).toBeFocused();

  await page.getByRole('button', { name: 'Cancel the order' }).press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await looksRight(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Cancel the order' })).toBeFocused();
  await expect(page.getByText('Placed', { exact: true })).toBeVisible();
});
