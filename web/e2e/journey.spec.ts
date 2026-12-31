import { expect } from '@playwright/test';
import { signIn, test } from './pages';

/** With @project, because `cluster.mjs test` runs it against the real services, through the gateway. */
test('from signing in to an archived car @project', async ({ page }, info) => {
  // Its own name, because the services keep the cars of earlier runs
  const name = `Family car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben');

  await page.getByRole('link', { name: 'Add a car' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Number plate').fill('test 001');
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText(`The car "${name}" was added.`)).toBeVisible();

  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Change the car' }).click();
  await expect(page.getByLabel('Name')).toHaveValue(name);
  await page.getByLabel('Make').fill('Toyota');
  await page.getByRole('button', { name: 'Save the changes' }).click();
  await expect(page.getByText('The changes are saved.')).toBeVisible();
  await expect(page.getByRole('definition')).toHaveText(['TEST 001', 'Toyota']);
  const address = page.url();

  await page.getByRole('link', { name: 'Add an insurance' }).click();
  await page.getByLabel('First day').fill('2026-04-01');
  await expect(page.getByLabel('Last day')).toHaveValue('2027-03-31');
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByText('The paper was added.')).toBeVisible();
  await expect(page.getByText('31 March 2027')).toBeVisible();

  await page.getByRole('button', { name: 'Archive the car' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive the car' }).click();
  await expect(page.getByText('The car is archived.')).toBeVisible();

  // A reload loses the token on purpose; the sign-in still knows the person and brings them back to the same page
  await page.reload();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bring back' })).toBeVisible();
  await expect(page.getByRole('definition')).toHaveText(['TEST 001', 'Toyota']);
  expect(page.url()).toBe(address);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

/** With @people, because it can run against the real services too. Not with @project: both together reach the limit of the gateway. */
test('a second person does not see the car, also not with its address @people', async ({
  page,
  browser,
  baseURL,
}, info) => {
  const name = `Private car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben');
  await page.getByRole('link', { name: 'Add a car' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();

  const other = await browser.newContext({ baseURL });
  try {
    const stranger = await other.newPage();
    await signIn(stranger, 'Anna');
    // This link comes together with the list, which is newest first: the car would be on the first page
    await expect(stranger.getByRole('link', { name: 'Archived cars' })).toBeVisible();
    await expect(stranger.getByText(name)).toBeHidden();
    await stranger.goto(page.url());
    await expect(stranger.getByText('This car does not exist.')).toBeVisible();
    await expect(stranger.getByText(name)).toBeHidden();
  } finally {
    await other.close();
  }
});
