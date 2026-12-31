import { expect } from '@playwright/test';
import { looksRight, signIn, test } from './pages';

const CALLS = '**/garage/v1/cars**';
/** A browser reports every refused answer, and these tests ask for them. */
const REFUSED = /Failed to load resource/;

test('somebody adds a car and reads its name in the list, with the keyboard alone', async ({ page }, info) => {
  const name = `Family car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben', 'cars');
  await expect(page.getByRole('heading', { name: 'Your cars' })).toBeVisible();
  const toForm = page.getByRole('link', { name: 'Add a car' });
  for (let i = 0; i < 12 && !(await toForm.evaluate((a) => a === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(toForm).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();
  await expect(page.getByRole('main')).toBeFocused();
  await looksRight(page);

  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/garage/')) sent.push(request.url());
  });
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Name')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Add the car' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Write a name for the car.')).toBeVisible();
  await expect(page.getByLabel('Name')).toBeFocused();
  expect(sent, 'nothing was sent').toEqual([]);
  await looksRight(page);

  await page.keyboard.type(name);
  await page.keyboard.press('Tab');
  await page.keyboard.type('test 001');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Your cars' })).toBeVisible();
  await expect(page.getByText(`The car "${name}" was added.`)).toBeVisible();
  await expect(page.getByRole('row').nth(1)).toHaveText(new RegExp(`${name}\\s*TEST 001`));
  await looksRight(page);

  // The form is gone from the history, and the message is said once
  await page.goBack();
  await expect(page.getByLabel('Name')).toBeHidden();
  await page.goto('/app/cars');
  await expect(page.getByRole('cell', { name })).toBeVisible();
  await expect(page.getByText('was added')).toBeHidden();
});

test('a long list comes in pages, also with the longest names', async ({ page }) => {
  await signIn(page, 'Anna', 'cars');
  await expect(page.getByText('20 cars')).toBeVisible();
  await looksRight(page);
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('40 cars')).toBeVisible();
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('45 cars')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show more' })).toBeHidden();
});

test('the menu leads to the cars and marks them, also in Bulgarian', async ({ page }) => {
  await signIn(page, 'Sam');
  await page.getByRole('link', { name: 'Your cars' }).click();
  await expect(page.getByText('You have no cars yet. Add your first one.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Your cars' })).toHaveAttribute('aria-current', 'page');
  await looksRight(page);
  await page.getByLabel('Language').selectOption('Български');
  await expect(page.getByText('Все още нямате коли. Добавете първата.')).toBeVisible();
  await looksRight(page);
  await page.getByRole('link', { name: 'Добави кола' }).click();
  await page.getByRole('button', { name: 'Добави колата' }).click();
  await expect(page.getByText('Напишете име на колата.')).toBeVisible();
  await looksRight(page);
});

test('while the answer is coming the page says so, and never that there are no cars', async ({ page }) => {
  let answer = (): void => undefined;
  const asked = new Promise<void>((done) => (answer = done));
  await page.route(CALLS, async (route) => {
    await asked;
    await route.continue();
  });
  await signIn(page, 'Anna', 'cars');
  await expect(page.getByRole('progressbar', { name: 'Loading your cars' })).toBeVisible();
  await expect(page.getByText('You have no cars yet')).toBeHidden();
  await looksRight(page);
  answer();
  await expect(page.getByText('20 cars')).toBeVisible();
});

test('a failure is not an empty list, and can be repeated', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await page.route(CALLS, (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: '{"title":"Down","status":503,"code":"SYSTEM_UNAVAILABLE","detail":"java.net.ConnectException","requestId":"complaint-4711"}',
    }),
  );
  await signIn(page, 'Anna', 'cars');
  const problem = page.getByRole('alert');
  await expect(problem).toContainText('The service is not available right now.');
  await expect(problem).toContainText('complaint-4711');
  await expect(page.getByText('You have no cars yet')).toBeHidden();
  await looksRight(page);

  await page.unroute(CALLS);
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('20 cars')).toBeVisible();
});

test('an answer that got lost does not make a second car, and the form keeps what was typed', async ({
  page,
  allowed,
}, info) => {
  allowed.push(/ERR_FAILED/);
  const name = `Trailer ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben', 'cars/new');
  let tries = 0;
  await page.route(CALLS, async (route) => {
    tries += 1;
    if (tries > 1) return route.continue();
    await route.fetch(); // it arrives there, but its answer does not come back
    return route.abort();
  });
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByRole('alert')).toContainText('The server does not answer.');
  await expect(page.getByLabel('Name')).toHaveValue(name);
  await looksRight(page);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByRole('cell', { name })).toHaveCount(1);
});
