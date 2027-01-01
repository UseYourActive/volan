import { expect, type Page } from '@playwright/test';
import {
  asNewPerson,
  chooseLanguage,
  expectWholeNames,
  looksRight,
  refuseRenewals,
  signIn,
  signOut,
  tabTo,
  test,
  fieldOf,
} from './pages';

const CALLS = '**/garage/v1/cars**';
/** A browser reports every refused answer, and these tests ask for them. */
const REFUSED = /Failed to load resource/;

test('somebody adds a car and reads its name in the list, with the keyboard alone', async ({ page }, info) => {
  const name = `Family car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  // A place in the list means something only when no other test adds to it, and only with an older car in it
  await asNewPerson(page);
  await addCar(page, 'Older car');
  await page.goto('/app/cars');
  await expect(page.getByRole('heading', { name: 'Your cars' })).toBeVisible();
  const toForm = page.getByRole('link', { name: 'Add a car' });
  await tabTo(page, toForm, 12);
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
    // Without a make the model is off, but the keyboard reaches it and hears why
    await page.keyboard.press('Tab');
    await expect(fieldOf(page, `${label} (optional)`, true)).toBeFocused();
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
  await expect(page.getByRole('row').nth(2)).toHaveText(/Older car/);
  await expect(page.getByRole('row'), 'the head and the two cars of this test').toHaveCount(3);
  await looksRight(page);

  // The form is gone from the history, and the message is said once
  await page.goBack();
  await expect(page.getByLabel('Name')).toBeHidden();
  await page.goto('/app/cars');
  await expect(page.getByRole('cell', { name })).toBeVisible();
  await expect(page.getByText('was added')).toBeHidden();
});

test('a screen reader hears which fields may stay empty, and nobody sees half of a name', async ({ page }) => {
  await signIn(page, 'Ben', 'cars/new');
  const expectNames = async (needed: string, optional: string[], word: string) => {
    await expect(page.getByRole('textbox', { name: needed, exact: true })).toBeVisible();
    for (const [i, name] of optional.entries()) {
      const role = i === 0 || i === 3 ? 'textbox' : 'combobox'; // make, model and fuel have a list
      await expect(page.getByRole(role, { name: `${name} (${word})`, exact: true })).toBeVisible();
    }
    await expectWholeNames(page);
    await looksRight(page);
  };
  await expectNames('Name', ['Number plate', 'Make', 'Model', 'Year', 'Fuel'], 'optional');
  await chooseLanguage(page, 'Български');
  await expectNames('Име', ['Регистрационен номер', 'Марка', 'Модел', 'Година', 'Гориво'], 'по желание');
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

test('a car from the second part of a long list opens', async ({ page }) => {
  await signIn(page, 'Anna');
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('40 cars')).toBeVisible();
  const link = page.getByRole('row').nth(30).getByRole('link');
  const name = (await link.textContent()) ?? '';
  const address = (await link.getAttribute('href')) ?? '';
  await link.click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(address);
  await looksRight(page);
});

test('somebody without cars reads what to do', async ({ page }) => {
  await signIn(page, 'Sam');
  await expect(page.getByText('There is no car in your list. Add one.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add a car' })).toBeVisible();
  await looksRight(page);
  await page.getByRole('link', { name: 'Archived cars' }).click();
  await expect(page.getByText('You have no archived cars.')).toBeVisible();
  await looksRight(page);
});

test('the menu leads to the cars and marks them, also in Bulgarian', async ({ page }) => {
  await signIn(page, 'Sam');
  await page.getByRole('link', { name: 'Your cars' }).click();
  await expect(page.getByText('There is no car in your list. Add one.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Your cars' })).toHaveAttribute('aria-current', 'page');
  await looksRight(page);
  await chooseLanguage(page, 'Български');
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
  await expect(problem).not.toContainText('java');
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
  const keys: (string | undefined)[] = [];
  await page.route(CALLS, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length > 1) return route.continue();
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
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
});

test('a form changed after a lost answer is another car', async ({ page, allowed }, info) => {
  allowed.push(/ERR_FAILED/);
  const name = `Trailer ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben', 'cars/new');
  await page.route(
    CALLS,
    async (route) => {
      await route.fetch(); // it arrives there, but its answer does not come back
      await route.abort();
    },
    { times: 1 },
  );
  await page.getByLabel('Name').fill(`${name} one`);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByRole('alert')).toContainText('The server does not answer.');
  await page.getByLabel('Name').fill(`${name} two`);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByRole('cell', { name: `${name} two` })).toHaveCount(1);
  await expect(page.getByRole('cell', { name: `${name} one` })).toHaveCount(1);
});

test('a wrong form is explained at every field, before anything is sent', async ({ page }) => {
  await signIn(page, 'Ben', 'cars/new');
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/garage/v1/cars')) sent.push(request.url());
  });
  await page.getByLabel('Name').fill('n'.repeat(61));
  await page.getByLabel('Number plate').fill('p'.repeat(13));
  await fieldOf(page, 'Make').fill('Toyotta');
  await page.getByLabel('Year').fill('1899');
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText('Write a shorter name, at most 60 characters.')).toBeVisible();
  await expect(page.getByText('Write at most 12 characters.')).toBeVisible();
  await expect(page.getByText('Choose from the list, or leave the field empty.')).toBeVisible();
  await expect(page.getByText(/Write a year from 1900 to \d{4}\./)).toBeVisible();
  await expect(page.getByLabel('Name')).toBeFocused();
  expect(sent, 'nothing was sent').toEqual([]);
  await looksRight(page);
});

test('a car that the service refuses is told in our words, and the form keeps what was typed', async ({
  page,
  allowed,
}) => {
  allowed.push(REFUSED);
  await signIn(page, 'Ben', 'cars/new');
  await page.route(CALLS, (route) =>
    route.fulfill({
      status: 400,
      contentType: 'application/problem+json',
      body: '{"title":"Refused","status":400,"code":"INVALID_REQUEST","detail":"java.lang.IllegalArgumentException","requestId":"complaint-4711"}',
    }),
  );
  await page.getByLabel('Name').fill('Family car');
  await page.getByLabel('Number plate').fill('TEST 001');
  await page.getByRole('button', { name: 'Add the car' }).click();
  const problem = page.getByRole('alert');
  await expect(problem).toContainText('Something in the form is not right. Please check it.');
  await expect(problem).toContainText('complaint-4711');
  await expect(problem).not.toContainText('java');
  await expect(page.getByLabel('Name')).toHaveValue('Family car');
  await expect(page.getByLabel('Number plate')).toHaveValue('TEST 001');
  await looksRight(page);
});

const ONE_CAR = '**/garage/v1/cars/*';

/** Steps enough for the links of a full page of cars: other tests add cars to the same list. */
const PAST_A_LIST = 80;

/** What the open list offers. The choice of the language has options too. */
const suggestions = (page: Page) => page.getByRole('listbox').getByRole('option');

/** Chooses from the list of the field that has the focus, with the keyboard alone. */
async function pick(page: Page, text: string, name: string): Promise<void> {
  await page.keyboard.type(text);
  await expect(suggestions(page)).toHaveText([name]);
  // Angular Material forgets the active entry in a timer of its own after the list changed; no person is that quick
  await page.evaluate(() => new Promise((done) => setTimeout(done, 20)));
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('option', { name })).toHaveClass(/active/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(page.locator(':focus')).toHaveValue(name);
}

async function addCar(page: Page, name: string): Promise<void> {
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByRole('cell', { name })).toBeVisible();
}

test('while one car is coming the page says so, and never that it does not exist', async ({ page }) => {
  let answer = (): void => undefined;
  const asked = new Promise<void>((done) => (answer = done));
  await page.route(ONE_CAR, async (route) => {
    await asked;
    await route.continue();
  });
  await signIn(page, 'Anna');
  await page.getByRole('link', { name: 'Family car', exact: true }).first().click();
  await expect(page.getByRole('progressbar', { name: 'Loading the car' })).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();
  await looksRight(page);
  answer();
  await expect(page.getByRole('heading', { name: 'Family car' })).toBeVisible();
  await expect(page.getByRole('definition')).toHaveCount(5);
});

test('a car that cannot be read is told in our words, and can be asked for again', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await signIn(page, 'Anna');
  await page.route(ONE_CAR, (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: '{"title":"Down","status":503,"code":"SYSTEM_UNAVAILABLE","detail":"java.net.ConnectException","requestId":"complaint-4711"}',
    }),
  );
  await page.getByRole('link', { name: 'Family car', exact: true }).first().click();
  const problem = page.getByRole('alert');
  await expect(problem).toContainText('The service is not available right now.');
  await expect(problem).toContainText('complaint-4711');
  await expect(problem).not.toContainText('java');
  await looksRight(page);

  await page.unroute(ONE_CAR);
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Family car' })).toBeVisible();
});

test('somebody opens a car, changes it and finds it changed after a reload, with the keyboard alone', async ({
  page,
}, info) => {
  const name = `Family car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await addCar(page, name);
  await tabTo(page, page.getByRole('link', { name }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page).toHaveTitle('Car – Volan');
  await expect(page.getByText('Only the name is known so far.')).toBeVisible();
  await expect(page.getByRole('term')).toHaveCount(0);
  await looksRight(page);

  await tabTo(page, page.getByRole('link', { name: 'Change the car' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Change the car' })).toBeVisible();
  await expect(page).toHaveTitle('Change the car – Volan');
  await expect(page.getByLabel('Name')).toHaveValue(name);
  await looksRight(page);

  // The order of the mockup, and the button is seen without scrolling
  await tabTo(page, page.getByRole('link', { name: 'Back to the car' }));
  await expect(page.getByRole('button', { name: 'Save the changes' })).toBeInViewport({ ratio: 1 });
  for (const label of ['Name', 'Number plate', 'Make', 'Model', 'Year']) {
    await page.keyboard.press('Tab');
    await expect(fieldOf(page, label === 'Name' ? label : `${label} (optional)`)).toBeFocused();
    if (label === 'Number plate') await page.keyboard.type('test 002');
    if (label === 'Make') await pick(page, 'тойо', 'Toyota');
    if (label === 'Model') {
      await pick(page, 'cor', 'Corolla');
      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name: 'The model is missing? Report it' })).toBeFocused();
    }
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
  // Such a text is not in the lists. A car from before them can have it, so the service is heard as for one of those
  const long = { make: 'm'.repeat(40), model: 'm'.repeat(40) };
  await page.route(ONE_CAR, async (route) => {
    const said = route.request().postDataJSON() as object | null;
    const postData = said ? { ...said, make: undefined, model: undefined } : undefined;
    const response = await route.fetch({ postData });
    await route.fulfill({ response, json: { ...((await response.json()) as object), ...long } });
  });
  await page.reload();
  await expect(fieldOf(page, 'Make')).toHaveValue(long.make);
  await expect(fieldOf(page, 'Model')).toHaveValue(long.model);
  await looksRight(page);
  await page.getByLabel('Year').fill('1');
  await page.getByRole('combobox', { name: 'Fuel' }).click();
  await page.getByRole('option', { name: 'CNG' }).click();
  await chooseLanguage(page, 'Български');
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

test('a make that is not in the list is explained at its field and never sent, in both languages', async ({
  page,
}, info) => {
  const name = `Typed ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await addCar(page, name);
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Change the car' }).click();
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PUT') sent.push(request.url());
  });
  await fieldOf(page, 'Make').fill('Toyotta');
  await expect(page.getByText('Nothing in the list fits.')).toBeVisible();
  await looksRight(page);
  await page.getByRole('button', { name: 'Save the changes' }).click();
  await expect(page.getByText('Choose from the list, or leave the field empty.')).toBeVisible();
  await expect(fieldOf(page, 'Make')).toBeFocused();
  await looksRight(page);
  await chooseLanguage(page, 'Български');
  await expect(page.getByText('Изберете от списъка или оставете полето празно.')).toBeVisible();
  await page.getByRole('button', { name: 'Запази промените' }).click();
  await expect(fieldOf(page, 'Марка (по желание)')).toBeFocused();
  await looksRight(page);
  expect(sent, 'nothing was sent').toEqual([]);
});

test('a refusal of the service because of a make is told in our words, in both languages', async ({
  page,
  allowed,
}) => {
  allowed.push(REFUSED);
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill('Family car');
  const refuse = async (code: string, button: string, told: string) => {
    await page.route(CALLS, (route) =>
      route.fulfill({ status: 422, contentType: 'application/problem+json', body: JSON.stringify({ code }) }),
    );
    await page.getByRole('button', { name: button }).click();
    await expect(page.getByRole('alert')).toContainText(told);
    await page.unroute(CALLS);
  };
  await refuse('MAKE_NOT_IN_LIST', 'Add the car', 'This make is not in the list.');
  await chooseLanguage(page, 'Български');
  await refuse('MODEL_NOT_OF_MAKE', 'Добави колата', 'Този модел го няма в списъка на марката.');
});

test('make and model are chosen with a press, and another make offers only its own models', async ({ page }, info) => {
  const name = `Chosen ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill(name);
  const model = fieldOf(page, 'Model (optional)');
  await expect(model).toBeDisabled();
  await expect(page.getByText('Choose the make first')).toBeVisible();
  for (const text of ['ау', 'au', 'AU']) {
    await fieldOf(page, 'Make').fill(text);
    await expect(suggestions(page)).toHaveText(['Audi']);
  }
  await looksRight(page); // with the open list
  await page.getByRole('option', { name: 'Audi' }).click();
  await model.click();
  await expect(suggestions(page)).toHaveText(['A3', 'A4']);
  await page.getByRole('option', { name: 'A3' }).click();
  const request = page.waitForRequest((r) => r.method() === 'POST' && r.url().includes('/garage/'));
  await page.getByRole('button', { name: 'Add the car' }).click();
  expect((await request).postDataJSON()).toEqual({ name, makeKey: 'audi', modelKey: 'a3' });

  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Change the car' }).click();
  await expect(model).toHaveValue('A3');
  await fieldOf(page, 'Make').fill('skoda');
  await page.getByRole('option', { name: 'Škoda' }).click();
  await expect(model).toHaveValue('');
  await model.click();
  await expect(suggestions(page)).toHaveText(['Octavia']);
  await page.getByRole('option', { name: 'Octavia' }).click();
  await page.getByRole('button', { name: 'Save the changes' }).click();
  await expect(page.getByRole('definition')).toHaveText(['Škoda', 'Octavia']);
});

test('the longest name of the list is readable and moves nothing sideways', async ({ page }) => {
  await signIn(page, 'Ben', 'cars/new');
  await fieldOf(page, 'Make').fill('bmw');
  await page.getByRole('option', { name: 'BMW' }).click();
  await fieldOf(page, 'Model (optional)').click();
  const longest = page.getByRole('option', { name: '2 Series Active Tourer' });
  await expect(longest).toBeInViewport({ ratio: 1 });
  await looksRight(page); // also finds a text that is cut off
  await longest.click();
  const field = fieldOf(page, 'Model (optional)');
  await expect(field).toHaveValue('2 Series Active Tourer');
  expect(await field.evaluate((e) => e.scrollWidth - e.clientWidth), 'cut off in the field').toBeLessThanOrEqual(0);
});

test('without the lists a car can be saved, and trying again loads them', async ({ page, allowed }, info) => {
  allowed.push(REFUSED);
  const MAKES = '**/garage/v1/makes**';
  await page.route(MAKES, (route) =>
    route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"code":"SYSTEM_UNAVAILABLE"}' }),
  );
  const name = `No lists ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await addCar(page, name);
  await page.getByRole('link', { name: 'Add a car' }).click();
  await expect(page.getByText('The list could not be loaded.')).toBeVisible();
  await looksRight(page);
  await page.unroute(MAKES);
  await page.getByRole('button', { name: 'Try again' }).click();
  await fieldOf(page, 'Make').fill('au');
  await expect(suggestions(page)).toHaveText(['Audi']);
});

test('a refused change keeps everything typed, and can be sent again', async ({ page, allowed }, info) => {
  allowed.push(REFUSED);
  const name = `Trailer ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await addCar(page, name);
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Change the car' }).click();
  await fieldOf(page, 'Make').fill('Toyota');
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
  await expect(fieldOf(page, 'Make')).toHaveValue('Toyota');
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
  await signOut(page);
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
  // The question takes the focus a moment after it is there, and would take it back from a faster Tab key
  await expect(question.getByRole('button', { name: 'Keep it in the list' })).toBeFocused();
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
  await expect(page).toHaveTitle('Archived cars – Volan');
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
  await fieldOf(page, 'Make').fill('Toyota');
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
  await expect(fieldOf(page, 'Make')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Bring back' })).toBeFocused();
  await looksRight(page);

  await page.keyboard.press('Enter');
  await expect(page.getByText('The car is back in your list.')).toBeFocused();
  await expect(fieldOf(page, 'Make')).toHaveValue('Toyota');
  await looksRight(page);
  await page.getByRole('button', { name: 'Save the changes' }).click();
  await expect(page.getByRole('definition')).toHaveText(['Toyota']);
});

test('an archived car in Bulgarian, with the longest name', async ({ page }, info) => {
  const name = `${info.project.name}${crypto.randomUUID().replaceAll('-', '')}`.padEnd(60, 'x');
  await addCar(page, name);
  await page.getByRole('link', { name }).click();
  await chooseLanguage(page, 'Български');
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

const KEPT = 'We kept what you typed. Check it and save.';
const TIME_OVER = 'You were signed out because the time was over.';
const NOT_SIGNED_IN = { status: 401, contentType: 'application/problem+json', body: '{"code":"NOT_SIGNED_IN"}' };

/** What this tab keeps of forms that are not saved. */
const drafts = (page: Page) =>
  page.evaluate(() => Object.entries({ ...sessionStorage }).filter(([key]) => key.startsWith('draft:')));

async function fillCar(page: Page, name: string, year = '2015'): Promise<void> {
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Number plate').fill('TEST 001');
  await fieldOf(page, 'Make').fill('toyo');
  await page.getByRole('option', { name: 'Toyota' }).click();
  await fieldOf(page, 'Model (optional)').fill('coro');
  await page.getByRole('option', { name: 'Corolla' }).click();
  await page.getByLabel('Year').fill(year);
  await page.getByRole('combobox', { name: 'Fuel' }).click();
  await page.getByRole('option', { name: 'LPG' }).click();
}

async function carIsThere(page: Page, name: string, year = '2015'): Promise<void> {
  await expect(page.getByRole('status').filter({ hasText: KEPT })).toBeVisible();
  await expect(page.getByLabel('Name')).toHaveValue(name);
  await expect(page.getByLabel('Number plate')).toHaveValue('TEST 001');
  await expect(fieldOf(page, 'Make')).toHaveValue('Toyota');
  await expect(fieldOf(page, 'Model')).toHaveValue('Corolla');
  await expect(page.getByLabel('Year')).toHaveValue(year);
  await expect(page.getByRole('combobox', { name: 'Fuel' })).toHaveText('LPG');
  expect(new URL(page.url()).pathname).toBe('/app/cars/new');
}

/** Saving is answered with 401, once. */
async function saveSignedOut(page: Page): Promise<void> {
  await page.route(CALLS, (route) => route.fulfill(NOT_SIGNED_IN), { times: 1 });
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText(TIME_OVER)).toBeVisible();
}

test('a new car is there again after the sign-in ran out while saving, and nothing is sent by itself', async ({
  page,
  allowed,
}, info) => {
  allowed.push(REFUSED);
  const name = `Kept car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben', 'cars/new');
  await fillCar(page, name);
  await saveSignedOut(page);
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/garage/v1/cars')) sent.push(request.url());
  });
  await page.getByRole('button', { name: 'Sign in' }).click();
  await carIsThere(page, name);
  await looksRight(page);
  expect(sent, 'nothing was sent').toEqual([]);
  expect(JSON.stringify(await drafts(page))).toContain(name);
  expect(JSON.stringify(await drafts(page))).not.toMatch(/eyJ|token/);

  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText(`The car "${name}" was added.`)).toBeVisible();
  expect(await drafts(page)).toEqual([]);
  await page.getByRole('link', { name: 'Add a car' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('');
  await expect(page.getByText(KEPT)).toBeHidden();
});

test('a new car is there again, to the last letter, when the time is over while somebody types', async ({
  page,
  allowed,
}, info) => {
  allowed.push(REFUSED);
  await page.clock.install();
  const name = `Kept car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben', 'cars/new');
  // A year that is not finished is no reason to lose it
  await fillCar(page, '', '18');
  await refuseRenewals(page);
  await page.getByLabel('Name').pressSequentially(name);
  await page.clock.fastForward('02:00:00');
  await expect(page.getByText(TIME_OVER)).toBeVisible();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await carIsThere(page, name, '18');

  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText(/Write a year from 1900 to \d{4}\./)).toBeVisible();
  await expect(page.getByLabel('Year')).toBeFocused();
  await looksRight(page);
});

test('a car that was saved while the sign-in ran out is not added twice', async ({ page, allowed }, info) => {
  allowed.push(REFUSED);
  const name = `Kept car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben', 'cars/new');
  await fillCar(page, name);
  const keys: (string | undefined)[] = [];
  await page.route(CALLS, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length > 1) return route.continue();
    await route.fetch(); // it arrives there, but the browser hears something else
    return route.fulfill(NOT_SIGNED_IN);
  });
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText(TIME_OVER)).toBeVisible();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await carIsThere(page, name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText(`The car "${name}" was added.`)).toBeVisible();
  await expect(page.getByRole('cell', { name })).toHaveCount(1);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
});

test('a second person on the same tab finds an empty form', async ({ page, context, allowed }) => {
  allowed.push(REFUSED);
  await signIn(page, 'Anna', 'cars/new');
  await fillCar(page, 'Private car');
  await saveSignedOut(page);
  expect(await drafts(page)).toHaveLength(1);
  await context.clearCookies();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('link', { name: 'Ben' }).click();
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();
  for (const label of ['Name', 'Number plate', 'Make', 'Model', 'Year'])
    await expect(fieldOf(page, label === 'Name' ? label : `${label} (optional)`)).toHaveValue('');
  await expect(page.getByText(KEPT)).toBeHidden();
  expect(await drafts(page)).toEqual([]);
});

test('signing out leaves nothing of a form, also when the sign-in does not answer', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill('Private car');
  expect(await drafts(page)).toHaveLength(1);
  await signOut(page);
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(await drafts(page)).toEqual([]);

  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill('Private car');
  expect(await drafts(page)).toHaveLength(1);
  await page.route('**/sign-out?*', (route) => route.abort());
  const asked = page.waitForRequest('**/sign-out?*');
  await signOut(page);
  await asked;
  await page.waitForURL('chrome-error://**'); // its own error page would interrupt the next step
  await page.goto('/app/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(await drafts(page)).toEqual([]);
});

test('what was kept is discarded only after a question, with the keyboard alone', async ({ page }) => {
  await signIn(page, 'Ben', 'cars/new');
  // Whoever only looks at the form keeps nothing
  await page.getByLabel('Name').press('Tab');
  await page.reload();
  await expect(page.getByLabel('Name')).toHaveValue('');
  await expect(page.getByText(KEPT)).toBeHidden();
  expect(await drafts(page)).toEqual([]);

  await fillCar(page, 'Family car');
  await page.reload();
  await carIsThere(page, 'Family car');
  const discard = page.getByRole('main').getByRole('button', { name: 'Discard what you typed' });
  await tabTo(page, discard);
  await page.keyboard.press('Enter');
  const question = page.getByRole('dialog', { name: 'Discard what you typed?' });
  await expect(question).toBeVisible();
  await looksRight(page);
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await expect(discard).toBeFocused();
  await carIsThere(page, 'Family car');
  expect(await drafts(page)).toHaveLength(1);

  await page.keyboard.press('Enter');
  // A question takes the focus a moment after it is there; a key pressed before that is lost
  await expect(question.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await tabTo(page, question.getByRole('button', { name: 'Discard what you typed' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('What you typed was discarded.')).toBeVisible();
  await expect(page.getByLabel('Name')).toBeFocused();
  await expect(page.getByLabel('Name')).toHaveValue('');
  await expect(page.getByRole('combobox', { name: 'Fuel' })).not.toHaveText('LPG');
  await expect(discard).toBeHidden();
  await looksRight(page);
  expect(await drafts(page)).toEqual([]);
  await page.reload();
  await expect(page.getByLabel('Name')).toHaveValue('');
  await expect(page.getByText(KEPT)).toBeHidden();
});

test('a kept car in Bulgarian', async ({ page }) => {
  await signIn(page, 'Ben', 'cars/new');
  await chooseLanguage(page, 'Български');
  await page.getByLabel('Име').fill('Семейна кола');
  await page.reload();
  await expect(page.getByText('Запазихме въведеното.')).toBeVisible();
  await expect(page.getByLabel('Име')).toHaveValue('Семейна кола');
  await expect(page.getByRole('button', { name: 'Добави колата' })).toBeInViewport({ ratio: 1 });
  await looksRight(page);
  await page.getByRole('button', { name: 'Изтрий въведеното' }).click();
  await expect(page.getByRole('dialog', { name: 'Да бъде ли изтрито въведеното?' })).toBeVisible();
  await looksRight(page);
});

test('a browser that keeps nothing for a form still adds the car', async ({ page }, info) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.startsWith('draft:')) throw new DOMException('full', 'QuotaExceededError');
      this[key] = value;
    };
  });
  await addCar(page, `Family car ${info.project.name} ${crypto.randomUUID().slice(0, 8)}`);
});
