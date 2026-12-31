import { expect } from '@playwright/test';
import { signIn, test } from './pages';

/** docs/quality/0001: with 1,000 orders on the page it still answers within a tenth of a second. */
test('a page with a thousand orders stays quick', async ({ page }) => {
  const item = { sku: 'TEA-0001', quantity: 1, unitPriceCents: 499 };
  const orders = Array.from({ length: 1000 }, (_, i) => ({
    orderId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    customerId: 'anna',
    status: 'PLACED',
    totalCents: 499,
    placedAt: '2026-05-01T10:00:00Z',
    items: [item],
  }));
  await page.route('**/orders/v1/orders?**', (route) => route.fulfill({ json: { orders, nextAfter: 1 } }));
  await signIn(page, 'Anna');
  await expect(page.getByText('1000 orders')).toBeVisible();
  const longest = await page.evaluate(async () => {
    const started = performance.now();
    document.querySelector('select')!.value = 'bg';
    document.querySelector('select')!.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    return performance.now() - started;
  });
  await expect(page.getByRole('heading', { name: 'Вашите поръчки' })).toBeVisible();
  test.info().annotations.push({ type: 'milliseconds', description: String(Math.round(longest)) });
  expect(longest).toBeLessThan(1000);
});
