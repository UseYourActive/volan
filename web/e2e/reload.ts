import { expect, type Page } from '@playwright/test';
import { expectSignedIn, signIn, test } from './pages';

const NEW_CAR = { name: 'Add a car' };

/** When a page comes back out of the cache of the browser, the load that `page.goBack()` otherwise waits for never comes. */
const UNTIL = { waitUntil: 'commit' } as const;
export const back = (page: Page) => page.goBack(UNTIL);

/** Anna opens the form for a new car from the list, so that the list is the page before. */
export async function fromTheListToTheForm(page: Page): Promise<void> {
  await signIn(page, 'Anna');
  await expect(page.getByText('20 cars')).toBeVisible();
  await page.getByRole('link', NEW_CAR).click();
  await expectTheForm(page);
}

/** Nothing is shown while the browser is on its way through the sign-in, so this also waits for the way back. */
export async function expectTheForm(page: Page, address = '/app/cars/new'): Promise<void> {
  await expect(page.getByRole('heading', NEW_CAR)).toBeVisible();
  await expectSignedIn(page);
  await expect(page).toHaveURL(address);
}

/** What holds with and without the cache of the browser. Playwright sets that cache for a whole file, so two files call this. */
export function testsOfAReload(): void {
  for (const [times, reloads] of [
    ['one reload', 1],
    ['two reloads in a row', 2],
  ] as const)
    test(`after ${times}, one press of "back" leads to the list, and "forward" to the form`, async ({ page }) => {
      await fromTheListToTheForm(page);
      const entries = () => page.evaluate(() => history.length);
      const before = await entries();
      for (let i = 0; i < reloads; i++) {
        await page.reload();
        await expectTheForm(page);
      }
      expect(await entries(), 'entries in the history').toBe(before);

      await back(page);
      await expect(page.getByText('20 cars')).toBeVisible();
      await expectSignedIn(page);
      await expect(page).toHaveURL('/app/cars');

      await page.goForward(UNTIL);
      await expectTheForm(page);
    });

  test('a reload keeps the query of the address', async ({ page }) => {
    await signIn(page, 'Anna', 'cars/new?x=1');
    await expectTheForm(page, '/app/cars/new?x=1');
    await page.reload();
    await expectTheForm(page, '/app/cars/new?x=1');
  });
}
