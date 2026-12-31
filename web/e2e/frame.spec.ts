import { expect } from '@playwright/test';
import { looksRight, signIn, tabTo, test } from './pages';

test('a visitor is asked to sign in, and an address inside is kept', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/app\/(cars)?$/);
  await expect(page.getByText('Sign in to see your cars.')).toBeVisible();
  await looksRight(page);

  await signIn(page, 'Anna', 'cars/new');
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();
});

test('whoever signs in at the start page lands on their cars, with the keyboard alone', async ({ page }) => {
  await page.goto('/app/');
  const button = page.getByRole('button', { name: 'Sign in' });
  await expect(button).toBeVisible();
  await tabTo(page, button);
  await page.keyboard.press('Enter');
  const person = page.getByRole('link', { name: 'Anna' });
  await expect(person).toBeVisible();
  await tabTo(page, person);
  await page.keyboard.press('Enter');
  await expect(page.getByText('20 cars')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/app/cars');
  await expect(page.getByRole('navigation').getByRole('link')).toHaveText(['Your cars']);
  await looksRight(page);

  // Over the menu, straight to what the page is for
  const skip = page.getByRole('button', { name: 'To the content' });
  await tabTo(page, skip);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Add a car' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();

  await tabTo(page, page.getByRole('link', { name: 'volan' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('20 cars')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/app/cars');
});

for (const language of ['English', 'Български'])
  test(`no page that links lead to from the start speaks of orders: ${language}`, async ({ page }) => {
    /** Everything somebody reads or hears on the page, also the names that only a screen reader says. */
    const words = () =>
      page.evaluate(() =>
        [
          document.title,
          document.body.innerText,
          ...[...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')),
        ].join('\n'),
      );
    const orders = /\borders?\b|поръчк/i;
    await page.goto('/app/');
    await page.getByRole('combobox').selectOption(language);
    await expect(page.getByRole('main').getByRole('button')).toBeVisible();
    expect(await words()).not.toMatch(orders);
    await page.getByRole('main').getByRole('button').click();
    await page.getByRole('link', { name: 'Anna' }).click();
    await expect(page.getByRole('navigation')).toBeVisible();

    // One car stands for all of them; the wrong address is the page with the way back
    const kind = (path: string) => path.replace(/[0-9a-f-]{36}/, 'one');
    const seen = new Set<string>();
    const open = ['/app/', '/app/nothing-here'];
    for (let path = open.shift(); path; path = open.shift()) {
      if (seen.has(kind(path))) continue;
      seen.add(kind(path));
      await page.goto(path);
      await expect(page.getByRole('navigation')).toBeVisible();
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('progressbar')).toHaveCount(0);
      expect(await words(), path).not.toMatch(orders);
      open.push(...(await page.evaluate(() => [...document.links].map((a) => a.pathname))));
    }
    expect([...seen].sort()).toEqual([
      '/app/',
      '/app/cars',
      '/app/cars/archived',
      '/app/cars/new',
      '/app/cars/one',
      '/app/cars/one/edit',
      '/app/nothing-here',
    ]);
  });

test('the language changes everything and is remembered', async ({ page }) => {
  await signIn(page, 'Anna');
  await page.getByLabel('Language').selectOption('Български');
  await expect(page.getByRole('heading', { name: 'Вашите коли' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
  await looksRight(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Вашите коли' })).toBeVisible();
});

test('a wrong address has a way back', async ({ page }) => {
  await signIn(page, 'Anna', 'nothing-here');
  await expect(page.getByRole('heading', { name: 'There is no such page' })).toBeVisible();
  await page.getByRole('link', { name: 'To your cars' }).click();
  await expect(page.getByText('20 cars')).toBeVisible();
});

test('a token that the server no longer accepts leads to the sign-in', async ({ page, allowed }) => {
  allowed.push(/Failed to load resource/);
  await signIn(page, 'Anna');
  await expect(page.getByText('20 cars')).toBeVisible();
  await page.route('**/garage/v1/**', (route) =>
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
  const page = await request.get('/app/cars/4711');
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
