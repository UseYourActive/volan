import { expect } from '@playwright/test';
import { fieldOf, signIn, standsStill, test } from './pages';

// What is wrong is explained when a field loses the focus. On the press of the button that made the page longer, the
// button went away below the finger, and the browser saw no click
const FORMS = [
  { address: 'new', typed: 'Year', button: 'Add the car', first: 'Name' },
  { address: 'fuel/new', typed: 'Amount', button: 'Note the fill', first: 'Kilometres' },
  { address: 'expenses/new', typed: 'Price', button: 'Note the expense', first: 'Kind' },
  { address: 'papers/new?kind=INSURANCE', typed: 'Price', button: 'Add the paper', first: 'Price' },
];

for (const { address, typed, button, first } of FORMS)
  test(`a slow press on "${button}" sends the form, also when a field becomes wrong`, async ({ page }) => {
    await signIn(page, 'Ben', 'cars/new');
    if (address !== 'new') {
      const name = `Car to press ${crypto.randomUUID().slice(0, 8)}`;
      await page.getByLabel('Name').fill(name);
      await page.getByRole('button', { name: 'Add the car' }).click();
      await page.getByRole('link', { name }).click();
      await expect(page.getByRole('heading', { name })).toBeVisible();
      await page.goto(`${page.url()}/${address}`);
    }
    const field = fieldOf(page, typed);
    await field.fill('?');
    const send = page.getByRole('button', { name: button });
    await send.hover();
    await standsStill(page);
    const before = await send.boundingBox();

    await page.mouse.down();
    await standsStill(page);
    expect(await send.boundingBox(), 'the button moved while it was pressed').toEqual(before);
    await page.mouse.up();

    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(fieldOf(page, first)).toBeFocused();
  });

test.describe('when the service refuses', () => {
  test.use({ allowed: [/Failed to load resource/] });

  test('the pressed button has the focus, and no ring after the mouse', async ({ page }) => {
    await signIn(page, 'Ben', 'cars/new');
    await page.route('**/garage/v1/cars', (route) =>
      route.request().method() === 'POST' ? route.fulfill({ status: 503 }) : route.fallback(),
    );
    await page.getByLabel('Name').fill('Car that is refused');
    const send = page.getByRole('button', { name: 'Add the car' });
    await send.click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(send).toBeFocused();
    await expect(send).toHaveCSS('outline-style', 'none');
  });
});
