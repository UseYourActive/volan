import { expect } from '@playwright/test';
import { test } from './pages';
import { expectTheForm, fromTheListToTheForm, testsOfAReload } from './reload';

// Without the cache that brings a page back as it was left: Playwright switches it off. With it: back.spec.ts
testsOfAReload();

test('a reload while the sign-in is down says so at the same address', async ({ page, allowed }) => {
  allowed.push(/Failed to load resource/);
  await fromTheListToTheForm(page);
  await page.goto('/app/cars/new?x=1');
  await expectTheForm(page, '/app/cars/new?x=1');
  await page.route('http://127.0.0.1:4202/**', (route) => route.abort());
  await page.reload();
  await expect(page.getByText('Signing in did not work. Please try it again.')).toBeVisible();
  await expect(page).toHaveURL('/app/cars/new?x=1');
});
