import { expect, type Locator, type Page } from '@playwright/test';
import { looksRight, signIn, test } from './pages';

/** The letters the browser really draws a text with, not those that a style asks for. */
async function lettersOf(page: Page, text: Locator): Promise<string[]> {
  await expect(text).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const browser = await page.context().newCDPSession(page);
  const mark = `look-${crypto.randomUUID()}`;
  await text.evaluate((element, name) => element.setAttribute('data-look', name), mark);
  await browser.send('DOM.enable');
  await browser.send('CSS.enable');
  const { root } = await browser.send('DOM.getDocument');
  const { nodeId } = await browser.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: `[data-look="${mark}"]`,
  });
  const { fonts } = await browser.send('CSS.getPlatformFontsForNode', { nodeId });
  return fonts.map(({ familyName, isCustomFont }) => `${familyName}${isCustomFont ? '' : ' of this computer'}`);
}

test('Bulgarian words and the euro are drawn in Sofia Sans, which only the client itself gives', async ({
  page,
  baseURL,
}) => {
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font' || /\.(woff2?|ttf|otf)\b|fonts\./.test(request.url()))
      asked.push(request.url());
  });
  await signIn(page, 'Anna');
  await page.getByLabel('Language').selectOption('Български');
  await page
    .getByRole('link', { name: /^Old van/ })
    .first()
    .click();
  const inspection = page.getByRole('link', { name: 'Технически преглед', exact: true });
  await expect(inspection).toBeVisible(); // or the words stand on the page that is just leaving
  // No text of the client says it yet, so it stands here for a word that somebody typed
  await page.getByRole('heading', { level: 1 }).evaluate((title) => {
    const words = document.createElement('p');
    words.textContent = 'Гражданска отговорност';
    title.after(words);
  });
  expect(await lettersOf(page, page.getByText('Гражданска отговорност'))).toEqual(['Sofia Sans']);
  expect(await lettersOf(page, inspection)).toEqual(['Sofia Sans']);
  await page.locator('summary').click();
  const euro = page.getByRole('table').getByText('€').first();
  expect(await lettersOf(page, euro)).toEqual(['Sofia Sans']);

  // The letters of the one large number; no page has one yet
  const faces = await page.evaluate(async () => {
    const loaded = await document.fonts.load('600 64px "Sofia Sans Semi Condensed"', '12 дни');
    return loaded.map((face) => face.status);
  });
  expect(faces).toEqual(['loaded', 'loaded']);

  expect(asked.length).toBeGreaterThanOrEqual(4);
  expect(asked.filter((url) => new URL(url).origin !== new URL(baseURL ?? '').origin)).toEqual([]);
  await looksRight(page);
});

test('a letter file is kept by the browser, and its licence is beside it', async ({ page, request }) => {
  const [file] = await Promise.all([page.waitForResponse(/\.woff2$/), page.goto('/app/')]);
  expect(file.headers()['content-type']).toBe('font/woff2');
  expect(file.headers()['cache-control']).toContain('immutable');
  const licence = await request.get('/app/sofia-sans-licence.txt');
  expect(await licence.text()).toContain('SIL OPEN FONT LICENSE Version 1.1');
});

test('digits have the same width in every text', async ({ page }) => {
  await signIn(page, 'Anna');
  await expect(page.getByText('20 cars')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const widths = await page.getByRole('heading', { level: 1 }).evaluate((title) =>
    ['1111', '8888'].map((digits) => {
      const text = document.createElement('span');
      text.textContent = digits;
      title.append(text);
      const { width } = text.getBoundingClientRect();
      text.remove();
      return width;
    }),
  );
  expect(widths[0]).toBeGreaterThan(0);
  expect(widths[0]).toBe(widths[1]);
});

// Without this test a check that finds nothing any more would look like a client that keeps the look
test('what leaves the look is found', async ({ page }) => {
  await page.goto('/app/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  const faults = {
    'font-size: 13px': 'text of 13 px',
    'color: var(--mat-sys-primary)': 'text of 16 px in the accent',
    'background: var(--mat-sys-primary)': 'filled with the accent',
    'border-bottom: 1px solid var(--mat-sys-primary)': 'a line in the accent',
    'outline: 1px solid var(--mat-sys-primary)': 'the focus in the accent',
    'width: 20px; overflow: hidden; white-space: nowrap': 'text cut off',
    'font-family: serif': 'text in serif',
  };
  for (const [css, says] of Object.entries(faults)) {
    await page.evaluate((style) => {
      const planted = document.createElement('p');
      planted.id = 'planted';
      planted.style.cssText = style;
      planted.textContent = 'Family car';
      document.querySelector('main')!.append(planted);
    }, css);
    await expect(looksRight(page), css).rejects.toThrow(says);
    await page.evaluate(() => document.querySelector('#planted')!.remove());
  }
  await looksRight(page);
});
