import { expect } from '@playwright/test';
import { looksRight, signIn, test } from './pages';

// People have the cache that brings a page back exactly as it was left. Playwright switches it off, and its small
// browser without a window does not have it at all
test.use({ channel: 'chromium', launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] } });

test('"back" from the sign-in after a reload shows the welcome page', async ({ page, context }) => {
  await signIn(page, 'Anna');
  await expect(page.getByText('20 orders')).toBeVisible();
  await context.clearCookies(); // the sign-in has forgotten the person, so it asks
  await page.addInitScript(() =>
    addEventListener('pageshow', ({ persisted }) => {
      if (persisted) document.documentElement.dataset['broughtBack'] = 'yes';
    }),
  );
  await page.reload();
  await expect(page.getByRole('link', { name: 'Anna' })).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page.locator('html'), 'the browser loaded the page anew').toHaveAttribute('data-brought-back', 'yes');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  await looksRight(page);
});
