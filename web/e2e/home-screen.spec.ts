import { expect, type Locator, type Page } from '@playwright/test';
import { chooseLanguage, looksRight, signIn, standsStill, tabTo, test } from './pages';

const HELP = 'Put Volan on the home screen';

/** What the page is told after a start from the home screen. Chromium cannot be asked to play it. */
async function installed(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => real(query === '(display-mode: standalone)' ? 'all' : query);
  });
}

test('the help says how, with the keyboard alone', async ({ page }) => {
  await page.goto('/app/');
  const help = page.locator('summary', { hasText: HELP });
  await expect(help).toBeVisible();
  const step = page.getByText('Choose "Add to Home Screen".');
  await expect(step).toBeHidden();
  await looksRight(page);
  await tabTo(page, help);
  await page.keyboard.press('Enter');
  await expect(step).toBeVisible();
  await looksRight(page);
  await page.keyboard.press('Enter');
  await expect(step).toBeHidden();
});

test('the help is told in Bulgarian too', async ({ page }) => {
  await page.goto('/app/');
  await chooseLanguage(page, 'Български');
  await page.getByText('Сложете Volan на началния екран').click();
  await expect(page.getByText('Отворете тази страница в Safari.')).toBeVisible();
  await looksRight(page);
});

test('opened from the home screen there is no help, and signing in comes back to where it began', async ({ page }) => {
  await installed(page);
  await page.goto('/app/cars/new');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByText(HELP)).toHaveCount(0);
  await looksRight(page);
  await signIn(page, 'Anna', 'cars/new');
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/app/cars/new');
});

const TOP = 47;
const BOTTOM = 34;

/** Everything to press or to read that lies in one of the two strips; what is scrolled out of the window is not there. */
const covered = (page: Page) =>
  page.evaluate(
    ([top, bottom]) => {
      const found: string[] = [];
      const look = (of: Element, name: string, { x, y, width, height }: DOMRect) => {
        if (width === 0 || height === 0 || y + height <= 0 || y >= innerHeight) return;
        const inStrip = [
          [Math.max(y, 0), Math.min(y + height, top)],
          [Math.max(y, innerHeight - bottom), Math.min(y + height, innerHeight)],
        ].filter(([from = 0, to = 0]) => to - from > 0.5);
        for (const [from = 0, to = 0] of inStrip) {
          // Below the strip in the colour of the page the body is hit, and where a list cuts it off, what lies behind the list
          const hit = document.elementFromPoint(Math.min(Math.max(x + width / 2, 0), innerWidth - 1), (from + to) / 2);
          const seen = hit && hit !== document.body && (of.contains(hit) || hit.contains(of));
          if (seen) found.push(`${name} at ${Math.round(y)} to ${Math.round(y + height)}`);
        }
      };
      for (const e of document.querySelectorAll('a, button, select, input, summary, [role="option"]'))
        look(e, e.outerHTML.slice(0, 80), e.getBoundingClientRect());
      const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        if (!node.textContent?.trim() || !node.parentElement) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const box of range.getClientRects()) look(node.parentElement, node.textContent.trim(), box);
      }
      return found;
    },
    [TOP, BOTTOM] as const,
  );

test('nothing to press or to read lies below the notch or the bar at the bottom', async ({ page }) => {
  const browser = await page.context().newCDPSession(page);
  await browser.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: TOP, bottom: BOTTOM } });

  /** At the beginning, in the middle and at the end; at both ends also nothing is hidden behind the strips. */
  const free = async (what: string) => {
    for (const part of [0, 0.5, 1]) {
      await page.evaluate((p) => scrollTo(0, p * document.documentElement.scrollHeight), part);
      expect(await covered(page), `${what}, scrolled to ${part}`).toEqual([]);
    }
    const last = await page.evaluate(() => {
      const main = document.querySelector('main');
      return main ? Math.max(...[...main.querySelectorAll('*')].map((e) => e.getBoundingClientRect().bottom)) : NaN;
    });
    // The menu of a phone stands on the bar of the phone, and the page ends above both
    const free = await page.evaluate((bottom) => {
      const menu = document.querySelector('header .bar');
      return menu && getComputedStyle(menu).position === 'fixed'
        ? menu.getBoundingClientRect().top
        : innerHeight - bottom;
    }, BOTTOM);
    expect(last, `${what}: the end can be scrolled free of the bar`).toBeLessThanOrEqual(free);
    await page.evaluate(() => scrollTo(0, 0));
    const first = await page.getByRole('banner').locator('a, select').first().boundingBox();
    expect(first?.y, `${what}: the header begins below the notch`).toBeGreaterThanOrEqual(TOP);
  };

  await page.goto('/app/');
  await page.getByText(HELP).click();
  await free('welcome');
  const skip = page.getByRole('button', { name: 'Skip to the content' });
  await skip.focus();
  expect((await skip.boundingBox())?.y).toBeGreaterThanOrEqual(TOP);
  await looksRight(page);

  await signIn(page, 'Anna');
  await expect(page.getByText('20 cars')).toBeVisible();
  await free('cars');
  await looksRight(page);

  await page.getByRole('link', { name: 'Family car', exact: true }).first().click();
  await expect(page.getByRole('definition')).toHaveCount(5);
  await free('car');
  await page.getByRole('button', { name: 'Archive the car' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await standsStill(page);
  expect(await covered(page), 'the question').toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: 'Change the car' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('Family car');
  await free('form');
  // So low that the list of the fuels does not fit: it reaches the edge of the window, upwards or downwards
  const size = page.viewportSize();
  await page.setViewportSize({ width: size?.width ?? 0, height: 400 });
  const fuel = page.getByRole('combobox', { name: 'Fuel' });
  for (const [where, y] of [
    ['upwards', 260],
    ['downwards', 80],
  ] as const) {
    await fuel.evaluate((e, to) => scrollBy(0, e.getBoundingClientRect().top - to), y);
    await fuel.press('Enter');
    await expect(page.getByRole('option', { name: 'CNG' })).toBeVisible();
    await standsStill(page); // for an instant the list is at another place
    expect(await covered(page), `the choice of the fuel, ${where}`).toEqual([]);
    const list = await page.getByRole('listbox').boundingBox();
    expect(list?.y, where).toBeGreaterThanOrEqual(TOP);
    expect((list?.y ?? 0) + (list?.height ?? NaN), where).toBeLessThanOrEqual(400 - BOTTOM);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
  }
});

test.describe('before the application runs, its texts are free of the notch and the bar too', () => {
  const SIDE = 47;

  /** The strips are drawn above the page, so a text below them counts as visible: only its place tells. */
  const isFree = async (page: Page, text: Locator) => {
    await expect(text).toBeVisible();
    const place = await text.evaluate((e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      const { top, right, bottom, left } = range.getBoundingClientRect();
      return { top, left, right: innerWidth - right, bottom: innerHeight - bottom };
    });
    expect(place.top, 'above').toBeGreaterThanOrEqual(TOP);
    expect(place.bottom, 'below').toBeGreaterThanOrEqual(BOTTOM);
    expect(place.left, 'left').toBeGreaterThanOrEqual(SIDE);
    expect(place.right, 'right').toBeGreaterThanOrEqual(SIDE);
    const { wider, higher } = await page.evaluate(() => ({
      wider: document.documentElement.scrollWidth - innerWidth,
      higher: document.documentElement.scrollHeight - innerHeight,
    }));
    expect(wider, 'the page can be moved sideways').toBeLessThanOrEqual(0);
    expect(higher, 'one sentence needs no scrolling').toBeLessThanOrEqual(0);
  };

  test.beforeEach(async ({ page }) => {
    const browser = await page.context().newCDPSession(page);
    const insets = { top: TOP, bottom: BOTTOM, left: SIDE, right: SIDE };
    await browser.send('Emulation.setSafeAreaInsetsOverride', { insets });
  });

  test('a slow start', async ({ page }) => {
    await page.route('**/app/config.json', () => undefined); // never answered
    await page.goto('/app/');
    await isFree(page, page.getByText('The page is loading'));
  });

  test('a start that fails', async ({ page, allowed }) => {
    allowed.push(/config\.json: 500/, /Failed to load resource/);
    await page.route('**/app/config.json', (route) => route.fulfill({ status: 500 }));
    await page.goto('/app/');
    await isFree(page, page.getByText('The page cannot start.'));
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('the sentence that it is needed', async ({ page }) => {
      await page.goto('/app/');
      const text = page.locator('noscript'); // getByText and toHaveText pass over it
      await isFree(page, text);
    });
  });
});
