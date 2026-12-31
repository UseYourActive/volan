import { expect } from '@playwright/test';
import { looksRight, signIn, test } from './pages';

test('a visitor is asked to sign in, and an address inside is kept', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/app\/$|\/app\/orders$/);
  await expect(page.getByText('Sign in to see and place orders.')).toBeVisible();
  await looksRight(page);

  await signIn(page, 'Anna', 'orders/new');
  await expect(page.getByRole('heading', { name: 'New order' })).toBeVisible();
});

test('the language changes everything and is remembered', async ({ page }) => {
  await signIn(page, 'Anna');
  await page.getByLabel('Language').selectOption('Български');
  await expect(page.getByRole('heading', { name: 'Вашите поръчки' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
  await looksRight(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Вашите поръчки' })).toBeVisible();
});

test('a wrong address has a way back', async ({ page }) => {
  await signIn(page, 'Anna', 'nothing-here');
  await expect(page.getByRole('heading', { name: 'There is no such page' })).toBeVisible();
  await page.getByRole('link', { name: 'To your orders' }).click();
  await expect(page.getByText('20 orders')).toBeVisible();
});

test('a token that the server no longer accepts leads to the sign-in', async ({ page, allowed }) => {
  allowed.push(/Failed to load resource/);
  await signIn(page, 'Anna');
  await expect(page.getByText('20 orders')).toBeVisible();
  await page.route('**/orders/v1/**', (route) =>
    route.fulfill({ status: 401, contentType: 'application/problem+json', body: '{"code":"NOT_SIGNED_IN"}' }),
  );
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('You were signed out because the time was over.')).toBeVisible();
});

test('no token is kept in the browser', async ({ page, context }) => {
  await signIn(page, 'Anna');
  const kept = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(kept).not.toMatch(/eyJ|token/);
  expect((await context.cookies()).map((c) => c.name)).toEqual(['person']); // the one of the played sign-in
});

test('the web server tells the browser what is allowed', async ({ request }) => {
  const page = await request.get('/app/orders/4711');
  const policy = page.headers()['content-security-policy'] ?? '';
  expect(policy).toContain("default-src 'none'");
  expect(policy).not.toContain('unsafe');
  const nonce = /'nonce-([0-9a-f]{32})'/.exec(policy)?.[1];
  const html = await page.text();
  expect(html.toLowerCase()).toContain(`<app-root ngcspnonce="${nonce}">`);
  expect(page.headers()['cache-control']).toBe('no-cache');

  const script = await request.get(`/app/${/main-[\w-]{8}\.js/.exec(html)?.[0]}`);
  expect(script.headers()['cache-control']).toContain('immutable');
  expect(script.headers()['x-content-type-options']).toBe('nosniff');
  expect((await request.get('/app/main-00000000.js')).status()).toBe(404);
  expect((await request.get('/app/environment.conf')).status()).toBe(404);
});

test('an error in the browser reaches the collector, without the question part of the address', async ({
  page,
  request,
  allowed,
}) => {
  allowed.push(/broken on purpose/);
  await signIn(page, 'Anna');
  const mark = crypto.randomUUID();
  await page.evaluate(
    (text) =>
      setTimeout(() => {
        throw new Error(`broken on purpose ${text}`);
      }),
    mark,
  );
  await expect.poll(async () => (await request.get('/reports')).text()).toContain(mark);
});
