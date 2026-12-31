import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, type Request, test as base } from '@playwright/test';

/** Pages that the design detector measures right now. Its own script tries a style that our policy refuses. */
export const measured = new WeakSet<Page>();
const REFUSED_STYLE = /^Applying inline style violates/;

/** Every test fails when the browser reports an error, also one that nobody sees on the page. */
export const test = base.extend<{ allowed: RegExp[] }>({
  allowed: [
    async ({ page }, use) => {
      const allowed: RegExp[] = [];
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (measured.has(page) && REFUSED_STYLE.test(message.text())) return;
        if (message.type() === 'error') errors.push(message.text());
      });
      await use(allowed);
      expect(errors.filter((e) => !allowed.some((a) => a.test(e)))).toEqual([]);
    },
    { auto: true },
  ],
});

export async function signIn(page: Page, person: string, to = 'cars'): Promise<void> {
  await page.goto(`/app/${to}`);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('link', { name: person }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

const renews = (request: Request) =>
  request.method() === 'POST' && !!request.postData()?.includes('grant_type=refresh_token');

/** Every request from now on that asks the sign-in for a new token. */
export function renewals(page: Page): Request[] {
  const asked: Request[] = [];
  page.on('request', (request) => {
    if (renews(request)) asked.push(request);
  });
  return asked;
}

/** The sign-in no longer knows the person. The browser reports the refused answer, so a test allows `Failed to load resource`. */
export async function refuseRenewals(page: Page): Promise<void> {
  await page.route('**/token', (route) =>
    renews(route.request())
      ? route.fulfill({
          status: 400,
          headers: { 'access-control-allow-origin': '*' },
          json: { error: 'invalid_grant' },
        })
      : route.fallback(),
  );
}

/** No name of a field ends in dots because it is too long for the field. */
export async function expectWholeNames(page: Page): Promise<void> {
  const names = page.locator('mat-form-field label');
  await expect(names.first()).toBeVisible();
  const cut = await names.evaluateAll((all) =>
    all.filter((name) => name.scrollWidth > name.clientWidth).map((name) => name.textContent),
  );
  expect(cut, 'names that are cut off').toEqual([]);
}

/** Until the wanted thing has the focus, as somebody without a mouse does it. */
export async function tabTo(page: Page, wanted: Locator, steps = 15): Promise<void> {
  for (let i = 0; i < steps && !(await wanted.evaluate((e) => e === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(wanted).toBeFocused();
}

/** Waits until nothing fades or moves any more: in the middle of a fade every colour is a wrong one. */
export async function standsStill(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const running = () =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity);
    // A dialog starts its fade one frame after it is there, so an empty list counts only after two frames
    do {
      await Promise.allSettled(running().map((a) => a.finished));
      await frame();
      await frame();
    } while (running().length > 0);
  });
}

/** What must be true of every page, in every state. */
export async function looksRight(page: Page): Promise<void> {
  const wider = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wider, 'the page can be moved sideways').toBeLessThanOrEqual(0);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await standsStill(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map((v) => `${colorScheme}: ${v.id} ${v.nodes.map((n) => n.html).join(' ')}`),
      'accessibility',
    ).toEqual([]);
  }
}
