import { expect } from '@playwright/test';
import { looksRight, test } from './pages';
import { back, expectTheForm, fromTheListToTheForm, testsOfAReload } from './reload';

// People have the cache that brings a page back exactly as it was left. Playwright switches it off, and its small
// browser without a window does not have it at all
test.use({ channel: 'chromium', launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] } });

testsOfAReload();

test.describe('when the sign-in has forgotten the person and asks after a reload', () => {
  test.beforeEach(async ({ page, context }) => {
    await fromTheListToTheForm(page);
    await context.clearCookies();
    await page.reload();
    await expect(page.getByRole('link', { name: 'Anna' })).toBeVisible();
  });

  test('"back" shows the welcome page at the address of the page before', async ({ page }) => {
    await back(page);
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    await expect(page).toHaveURL('/app/cars');
    await looksRight(page);
  });

  test('who says who they are lands on the page they had reloaded', async ({ page }) => {
    await page.getByRole('link', { name: 'Anna' }).click();
    await expectTheForm(page);
  });
});

test('"back" from the sign-in after the button brings the welcome page back as it was left', async ({ page }) => {
  await page.addInitScript(() =>
    addEventListener('pageshow', ({ persisted }) => {
      if (persisted) document.documentElement.dataset['broughtBack'] = 'yes';
    }),
  );
  await page.goto('/app/cars');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('link', { name: 'Anna' })).toBeVisible();
  await back(page);
  await expect(page.locator('html'), 'the browser loaded the page anew').toHaveAttribute('data-brought-back', 'yes');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  await looksRight(page);
});
