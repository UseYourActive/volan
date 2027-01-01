import { expect } from '@playwright/test';
import { chooseLanguage, looksRight, signIn, tabTo, test } from './pages';

test('a visitor is asked to sign in, and an address inside is kept', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/app\/(cars)?$/);
  await expect(page.getByText('Volan is for invited people.')).toBeVisible();
  await looksRight(page);

  await signIn(page, 'Anna', 'cars/new');
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();
});

test('whoever signs in at the start page lands on what ends next, with the keyboard alone', async ({ page }) => {
  await page.goto('/app/');
  const button = page.getByRole('button', { name: 'Sign in' });
  await expect(button).toBeVisible();
  await tabTo(page, button);
  await page.keyboard.press('Enter');
  const person = page.getByRole('link', { name: 'Anna' });
  await expect(person).toBeVisible();
  await tabTo(page, person);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'What ends next' })).toBeVisible();
  await expect(page.getByText('20 papers')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/app/');
  const menu = page.getByRole('navigation').getByRole('link');
  // Behind the first name stands the number of her open reminders
  await expect(menu).toHaveText([/^\s*What ends next\s*\d+\s*\d+ reminders\s*$/, 'Your cars']);
  await expect(menu.first()).toHaveAttribute('aria-current', 'page');
  await looksRight(page);

  await tabTo(page, menu.last());
  await page.keyboard.press('Enter');
  await expect(page.getByText('20 cars')).toBeVisible();
  await expect(menu.last()).toHaveAttribute('aria-current', 'page');
  await expect(menu.first()).not.toHaveAttribute('aria-current');

  // Over the menu, straight to what the page is for
  const skip = page.getByRole('button', { name: 'Skip to the content' });
  await tabTo(page, skip, 30); // behind all the cars of the page
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Add a car' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();

  await tabTo(page, page.getByRole('link', { name: 'Volan' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'What ends next' })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/app/');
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
    await chooseLanguage(page, language);
    await expect(page.getByRole('main').getByRole('button')).toBeVisible();
    expect(await words()).not.toMatch(orders);
    await page.getByRole('main').getByRole('button').click();
    await page.getByRole('link', { name: 'Anna' }).click();
    await expect(page.getByRole('banner').getByRole('navigation')).toBeVisible();

    // One car stands for all of them, and so does one of its papers, fills and expenses; the wrong address is the page with the way back
    const kind = (path: string) => path.replace(/[0-9a-f-]{36}/g, 'one');
    const seen = new Set<string>();
    const open = ['/app/', '/app/nothing-here'];
    for (let path = open.shift(); path; path = open.shift()) {
      if (seen.has(kind(path))) continue;
      seen.add(kind(path));
      await page.goto(path);
      await expect(page.getByRole('banner').getByRole('navigation')).toBeVisible();
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('progressbar')).toHaveCount(0);
      expect(await words(), path).not.toMatch(orders);
      // The report of a missing model leads to GitHub, which is not ours to read
      const ours = () => [...document.links].filter((a) => a.origin === location.origin).map((a) => a.pathname);
      open.push(...(await page.evaluate(ours)));
    }
    expect([...seen].sort()).toEqual([
      '/app/',
      '/app/cars',
      '/app/cars/archived',
      '/app/cars/new',
      '/app/cars/one',
      '/app/cars/one/costs',
      '/app/cars/one/edit',
      '/app/cars/one/expenses',
      '/app/cars/one/expenses/new',
      '/app/cars/one/expenses/one',
      '/app/cars/one/fuel',
      '/app/cars/one/fuel/new',
      '/app/cars/one/fuel/one',
      '/app/cars/one/papers/new',
      '/app/cars/one/papers/one',
      '/app/nothing-here',
    ]);
  });

test('the language changes everything and is remembered', async ({ page }) => {
  await signIn(page, 'Anna');
  await chooseLanguage(page, 'Български');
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
  // The whole policy: whoever changes what a browser may do changes this too
  expect(policy.replace(/nonce-[0-9a-f]{32}/, 'nonce-N').replace(/(connect-src 'self') [^;]+/, '$1 SIGN-IN')).toBe(
    "default-src 'none'; script-src 'self'; style-src 'self' 'nonce-N'; img-src 'self' data:; manifest-src 'self'; font-src 'self'; connect-src 'self' SIGN-IN; base-uri 'self'; form-action 'none'; frame-ancestors 'none'; object-src 'none'",
  );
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

test('the browser takes the manifest without an error', async ({ page }) => {
  await page.goto('/app/');
  const browser = await page.context().newCDPSession(page);
  const { url, errors, data } = await browser.send('Page.getAppManifest');
  expect(new URL(url).pathname).toBe('/app/manifest.webmanifest');
  expect(errors).toEqual([]);
  expect(JSON.parse(data ?? '')).toMatchObject({
    name: 'Volan',
    start_url: '/app/',
    scope: '/app/',
    display: 'standalone',
  });
});

/** Width and height of a PNG, and whether it can have transparent places: colour type 2 is RGB alone. */
function png(file: Buffer): { size: string; transparent: boolean } {
  expect(file.toString('latin1', 1, 4)).toBe('PNG');
  return {
    size: `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`,
    transparent: file[25] !== 2 || file.includes('tRNS'),
  };
}

test('every picture for the home screen is there and has the size it says', async ({ page, request }) => {
  const answer = await request.get('/app/manifest.webmanifest');
  expect(answer.status()).toBe(200);
  expect(answer.headers()['content-type']).toBe('application/manifest+json');
  expect(answer.headers()['cache-control']).toBe('no-cache');
  const { icons } = (await answer.json()) as {
    icons: { src: string; sizes: string; type: string; purpose?: string }[];
  };
  expect(icons.map((i) => [i.sizes, i.purpose])).toEqual([
    ['192x192', undefined],
    ['512x512', undefined],
    ['512x512', 'maskable'],
  ]);
  for (const icon of icons) {
    const picture = await request.get(new URL(icon.src, answer.url()).href);
    expect(picture.status(), icon.src).toBe(200);
    expect(picture.headers()['content-type']).toBe(icon.type);
    expect(png(await picture.body()).size, icon.src).toBe(icon.sizes);
  }

  await page.goto('/app/');
  const apple = page.locator('link[rel="apple-touch-icon"]');
  await expect(apple).toHaveAttribute('sizes', '180x180');
  const picture = await request.get(await apple.evaluate((link: HTMLLinkElement) => link.href));
  expect(picture.headers()['content-type']).toBe('image/png');
  expect(png(await picture.body())).toEqual({ size: '180x180', transparent: false });
});

test('the drawing of the icon stays whole when a phone cuts a circle out of it', async ({ page }) => {
  await page.goto('/app/');
  const seen = await page.evaluate(async () => {
    const picture = new Image();
    picture.src = 'icon-maskable-512.png';
    await picture.decode();
    const canvas = document.createElement('canvas');
    const size = (canvas.width = canvas.height = picture.naturalWidth);
    const context = canvas.getContext('2d')!;
    context.drawImage(picture, 0, 0);
    const { data } = context.getImageData(0, 0, size, size);
    const background = data.slice(0, 4).join();
    let outside = 0;
    let white = 0;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const at = (y * size + x) * 4;
        const colour = data.slice(at, at + 4).join();
        // A phone keeps at least the circle in the middle that is 80 % as wide as the picture
        if (Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) > size * 0.4) outside += +(colour !== background);
        else white += +(colour === '255,255,255,255');
      }
    return { size, background, outside, white };
  });
  expect(seen).toMatchObject({ size: 512, background: '31,95,91,255', outside: 0 });
  expect(seen.white, 'white places inside the circle').toBeGreaterThan(0);
});

test('the bar of the phone has the colour of the header, light and dark', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/app/');
    const header = page.locator('header');
    await expect(header).toBeVisible();
    const said = await page.locator(`meta[name="theme-color"][media*="${colorScheme}"]`).getAttribute('content');
    const rgb = [1, 3, 5].map((at) => parseInt(said?.slice(at, at + 2) ?? '', 16)).join(', ');
    await expect(header).toHaveCSS('background-color', `rgb(${rgb})`);
  }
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
