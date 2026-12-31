import { expect, type Locator, type Page } from '@playwright/test';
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
  for (const label of ['Number plate', 'Make', 'Model', 'Year', 'Fuel']) {
    await page.keyboard.press('Tab');
    await expect(page.getByLabel(label, { exact: true })).toBeFocused();
  }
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
  await expect(page.getByText('There is no car in your list. Add one.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Your cars' })).toHaveAttribute('aria-current', 'page');
  await looksRight(page);
  await page.getByLabel('Language').selectOption('Български');
  await expect(page.getByText('Няма коли в списъка ви. Добавете кола.')).toBeVisible();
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
  await expect(page.getByText('There is no car')).toBeHidden();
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
  await expect(page.getByText('There is no car')).toBeHidden();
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

const ONE_CAR = '**/garage/v1/cars/*';

/** Steps enough for the links of a full page of cars: other tests add cars to the same list. */
const PAST_A_LIST = 80;

/** Until the wanted thing has the focus, as somebody without a mouse does it. */
async function tabTo(page: Page, wanted: Locator, steps = 15): Promise<void> {
  for (let i = 0; i < steps && !(await wanted.evaluate((e) => e === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(wanted).toBeFocused();
}

async function addCar(page: Page, name: string): Promise<void> {
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByRole('cell', { name })).toBeVisible();
}

test('somebody opens a car, changes it and finds it changed after a reload, with the keyboard alone', async ({
  page,
}, info) => {
  const name = `Family car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await addCar(page, name);
  await tabTo(page, page.getByRole('link', { name }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page).toHaveTitle('Car – volan');
  await expect(page.getByText('Only the name is known so far.')).toBeVisible();
  await expect(page.getByRole('term')).toHaveCount(0);
  await looksRight(page);

  await tabTo(page, page.getByRole('link', { name: 'Change the car' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Change the car' })).toBeVisible();
  await expect(page).toHaveTitle('Change the car – volan');
  await expect(page.getByLabel('Name')).toHaveValue(name);
  await looksRight(page);

  // The order of the mockup, and the button is seen without scrolling
  await tabTo(page, page.getByRole('link', { name: 'Back to the car' }));
  await expect(page.getByRole('button', { name: 'Save the changes' })).toBeInViewport({ ratio: 1 });
  for (const label of ['Name', 'Number plate', 'Make', 'Model', 'Year']) {
    await page.keyboard.press('Tab');
    await expect(page.getByLabel(label, { exact: label !== 'Name' })).toBeFocused();
    if (label === 'Number plate') await page.keyboard.type('test 002');
    if (label === 'Make') await page.keyboard.type('Toyota');
    if (label === 'Model') await page.keyboard.type('Corolla');
    if (label === 'Year') await page.keyboard.type('1899');
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Fuel' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Diesel' })).toBeVisible();
  await looksRight(page);
  await page.keyboard.type('Die');
  await expect(page.getByRole('option', { name: 'Diesel' })).toHaveClass(/active/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('combobox', { name: 'Fuel' })).toHaveText('Diesel');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Save the changes' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Write a year from 1900 to \d{4}\./)).toBeVisible();
  await expect(page.getByLabel('Year')).toBeFocused();
  await looksRight(page);

  await page.getByLabel('Year').press('ControlOrMeta+a');
  await page.keyboard.type('2015');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByText('The changes are saved.')).toBeVisible();
  const facts = ['TEST 002', 'Toyota', 'Corolla', '2015', 'Diesel'];
  await expect(page.getByRole('definition')).toHaveText(facts);
  await looksRight(page);

  await page.reload();
  await expect(page.getByRole('definition')).toHaveText(facts);
  await expect(page.getByText('The changes are saved.')).toBeHidden();
  await page.getByRole('link', { name: 'All cars' }).click();
  await expect(page.getByRole('row', { name: new RegExp(`${name}\\s*TEST 002`) })).toBeVisible();
});

test('the longest name moves nothing sideways, also in Bulgarian', async ({ page }, info) => {
  const name = `${info.project.name}${crypto.randomUUID().replaceAll('-', '')}`.padEnd(60, 'x');
  await addCar(page, name);
  await looksRight(page);
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Change the car' }).click();
  await page.getByLabel('Make').fill('m'.repeat(40));
  await page.getByLabel('Model').fill('m'.repeat(40));
  await page.getByLabel('Year').fill('1');
  await page.getByRole('combobox', { name: 'Fuel' }).click();
  await page.getByRole('option', { name: 'CNG' }).click();
  await page.getByLabel('Language').selectOption('Български');
  await page.getByRole('button', { name: 'Запази промените' }).click();
  await expect(page.getByText(/Напишете година от 1900 до \d{4}\./)).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Гориво' })).toHaveText('Метан (CNG)');
  await looksRight(page);
  await page.getByLabel('Година').fill('2015');
  await page.getByRole('button', { name: 'Запази промените' }).click();
  await expect(page.getByText('Промените са запазени.')).toBeVisible();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await looksRight(page);
});

test('a refused change keeps everything typed, and can be sent again', async ({ page, allowed }, info) => {
  allowed.push(REFUSED);
  const name = `Trailer ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await addCar(page, name);
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Change the car' }).click();
  await page.getByLabel('Make').fill('Toyota');
  await page.getByRole('combobox', { name: 'Fuel' }).click();
  await page.getByRole('option', { name: 'Electric' }).click();
  await page.route(ONE_CAR, (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: '{"title":"Down","status":503,"code":"SYSTEM_UNAVAILABLE","requestId":"complaint-4711"}',
    }),
  );
  await page.getByRole('button', { name: 'Save the changes' }).click();
  await expect(page.getByRole('alert')).toContainText('The service is not available right now.');
  await expect(page.getByLabel('Name')).toHaveValue(name);
  await expect(page.getByLabel('Make')).toHaveValue('Toyota');
  await expect(page.getByRole('combobox', { name: 'Fuel' })).toHaveText('Electric');
  await looksRight(page);
  await page.unroute(ONE_CAR);
  await page.getByRole('button', { name: 'Save the changes' }).click();
  await expect(page.getByRole('definition')).toHaveText(['Toyota', 'Electric']);
});

test('the car of somebody else and an unknown one do not exist', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await signIn(page, 'Anna', 'cars');
  const hers = await page.getByRole('cell').getByRole('link').first().getAttribute('href');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await signIn(page, 'Ben', 'cars');
  for (const address of [hers ?? '', `/app/cars/${crypto.randomUUID()}`, '/app/cars/my-car']) {
    for (const path of [address, `${address}/edit`]) {
      await page.goto(path);
      await expect(page.getByRole('alert')).toContainText('This car does not exist.');
      await expect(page.getByRole('link', { name: 'All cars' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Try again' })).toBeHidden();
      await expect(page.getByRole('link', { name: 'Change the car' })).toBeHidden();
    }
  }
  await looksRight(page);
});

test('somebody archives a car after a question and brings it back, with the keyboard alone', async ({ page }, info) => {
  const name = `Sold car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await addCar(page, name);
  await tabTo(page, page.getByRole('link', { name }));
  await page.keyboard.press('Enter');
  const changes: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/archive')) changes.push(request.method());
  });
  const archive = page.getByRole('main').getByRole('button', { name: 'Archive the car' });
  await tabTo(page, archive);
  await page.keyboard.press('Enter');
  const question = page.getByRole('dialog', { name: 'Archive this car?' });
  await expect(question).toBeVisible();
  await looksRight(page);
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await expect(archive).toBeFocused();
  expect(changes, 'Escape changes nothing').toEqual([]);

  await page.keyboard.press('Enter');
  await tabTo(page, question.getByRole('button', { name: 'Archive the car' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('The car is archived.')).toBeVisible();
  const back = page.getByRole('button', { name: 'Bring back' });
  await expect(back).toBeFocused();
  await expect(page.getByRole('link', { name: 'Change the car' })).toBeHidden();
  await looksRight(page);

  await tabTo(page, page.getByRole('link', { name: 'All cars' }));
  await page.keyboard.press('Enter');
  const toArchived = page.getByRole('link', { name: 'Archived cars' });
  await expect(toArchived).toBeVisible();
  await expect(page.getByRole('link', { name })).toBeHidden();
  await tabTo(page, toArchived, PAST_A_LIST);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Archived cars' })).toBeVisible();
  await expect(page).toHaveTitle('Archived cars – volan');
  await expect(page.getByRole('link', { name })).toBeVisible();
  await looksRight(page);

  await tabTo(page, page.getByRole('link', { name }), PAST_A_LIST);
  await page.keyboard.press('Enter');
  await tabTo(page, back);
  await page.keyboard.press('Enter');
  await expect(page.getByText('The car is back in your list.')).toBeVisible();
  await expect(archive).toBeFocused();
  await looksRight(page);
  expect(changes).toEqual(['PUT', 'DELETE']);
  await tabTo(page, page.getByRole('link', { name: 'All cars' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name })).toBeVisible();
});

test('a car archived meanwhile is offered back instead of the form, and nothing typed is lost', async ({
  page,
  allowed,
}, info) => {
  allowed.push(REFUSED);
  const name = `Sold car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await addCar(page, name);
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Change the car' }).click();
  await page.getByLabel('Make').fill('Toyota');
  // Another window does it: the same person, with the token of this one
  await page.route(
    ONE_CAR,
    async (route) => {
      const { authorization = '' } = await route.request().allHeaders();
      await page.request.put(`${route.request().url()}/archive`, { headers: { authorization } });
      await route.continue();
    },
    { times: 1 },
  );
  const refusal = page.waitForResponse((r) => r.request().method() === 'PUT');
  await page.getByRole('button', { name: 'Save the changes' }).click();
  expect((await refusal).status()).toBe(409);
  await expect(page.getByRole('alert')).toContainText('This car is archived. Bring it back to change it.');
  await expect(page.getByLabel('Make')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Bring back' })).toBeFocused();
  await looksRight(page);

  await page.keyboard.press('Enter');
  await expect(page.getByText('The car is back in your list.')).toBeFocused();
  await expect(page.getByLabel('Make')).toHaveValue('Toyota');
  await looksRight(page);
  await page.getByRole('button', { name: 'Save the changes' }).click();
  await expect(page.getByRole('definition')).toHaveText(['Toyota']);
});

test('an archived car in Bulgarian, with the longest name', async ({ page }, info) => {
  const name = `${info.project.name}${crypto.randomUUID().replaceAll('-', '')}`.padEnd(60, 'x');
  await addCar(page, name);
  await page.getByRole('link', { name }).click();
  await page.getByLabel('Language').selectOption('Български');
  await page.getByRole('button', { name: 'Архивирай колата' }).click();
  await expect(page.getByRole('dialog', { name: 'Да бъде ли архивирана колата?' })).toBeVisible();
  await looksRight(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Архивирай колата' }).click();
  await expect(page.getByText('Колата е архивирана.')).toBeVisible();
  await looksRight(page);
  await page.goto(`${page.url()}/edit`);
  await expect(page.getByText('Тази кола е архивирана. Върнете я, за да я промените.')).toBeVisible();
  await looksRight(page);
  await page.goto('/app/cars/archived');
  await expect(page.getByRole('heading', { name: 'Архивирани коли' })).toBeVisible();
  await expect(page.getByRole('link', { name })).toBeVisible();
  await looksRight(page);
});
