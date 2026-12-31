import { expect } from '@playwright/test';
import { signIn, test } from './pages';

/** docs/quality/0001: with 1,000 cars on the page it still answers within a second. */
test('a page with a thousand cars stays quick', async ({ page }) => {
  const cars = Array.from({ length: 1000 }, (_, i) => ({
    carId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    name: `Family car ${i}`,
    plate: `TEST ${i}`,
    make: 'Toyota',
    model: 'Corolla',
    year: 2015,
    fuel: 'PETROL',
    createdAt: '2026-05-01T10:00:00Z',
  }));
  await page.route('**/garage/v1/cars?**', (route) => route.fulfill({ json: { cars, nextAfter: 1 } }));
  await signIn(page, 'Anna');
  await expect(page.getByText('1000 cars')).toBeVisible();
  const longest = await page.evaluate(async () => {
    const started = performance.now();
    document.querySelector('select')!.value = 'bg';
    document.querySelector('select')!.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    return performance.now() - started;
  });
  await expect(page.getByRole('heading', { name: 'Вашите коли' })).toBeVisible();
  test.info().annotations.push({ type: 'milliseconds', description: String(Math.round(longest)) });
  expect(longest).toBeLessThan(1000);
});
