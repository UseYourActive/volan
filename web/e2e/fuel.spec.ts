import { expect, type Page } from '@playwright/test';
import { chooseLanguage, looksRight, signIn, tabTo, test } from './pages';

const FILLS = '**/garage/v1/cars/*/fills**';
/** A browser reports every refused answer, and these tests ask for them. */
const REFUSED = /Failed to load resource/;
const NOT_SIGNED_IN = { status: 401, contentType: 'application/problem+json', body: '{"code":"NOT_SIGNED_IN"}' };
const NOW = '2026-12-31T12:00:00+02:00';
/** Steps that also reach what stands behind everything else. */
const PAST_THE_PAGE = 30;

interface Said {
  filledOn: string;
  odometerKm: number;
  fuel?: string;
  amountMilli: number;
  totalCents: number;
  full: boolean;
  missedBefore?: boolean;
}

const FIRST: Said = { filledOn: '2026-12-01', odometerKm: 84_000, amountMilli: 40_000, totalCents: 5500, full: true };

/** A new car of Ben with this fuel and these fills, and the list of its fills is open. */
async function openFuelOf(page: Page, fuel: string, ...fills: Said[]): Promise<void> {
  const name = `Car with fills ${crypto.randomUUID().slice(0, 8)}`;
  let token = '';
  page.on('request', (request) => {
    if (request.url().includes('/garage/')) token = request.headers()['authorization'] ?? token;
  });
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill(name);
  await page.getByRole('combobox', { name: 'Fuel' }).click();
  await page.getByRole('option', { name: fuel }).click();
  await page.getByRole('button', { name: 'Add the car' }).click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByText('No fills noted yet')).toBeVisible();
  const carId = new URL(page.url()).pathname.split('/').at(-1);
  for (const data of fills) {
    const added = await page.request.post(`/garage/v1/cars/${carId}/fills`, {
      data,
      headers: { Authorization: token, 'Idempotency-Key': crypto.randomUUID() },
    });
    expect(added.status()).toBe(201);
  }
  await page.getByRole('link', { name: 'Fuel and consumption' }).click();
  await expect(page.getByRole('heading', { name: 'Fuel and consumption' })).toBeVisible();
  await expect(page.getByText(name)).toBeVisible();
}

const row = (page: Page, day: string) => page.getByRole('row').filter({ hasText: day });

test('somebody notes, corrects and deletes a fill, with the keyboard alone', async ({ page }) => {
  test.slow(); // looks at every state, light and dark
  await page.clock.setFixedTime(new Date(NOW));
  await openFuelOf(page, 'Petrol', FIRST);
  await expect(page).toHaveTitle('Fuel and consumption – Volan');
  await expect(row(page, '1 December 2026')).toContainText('First full tank');
  await expect(page.getByRole('link', { name: 'Note a fill' })).toBeInViewport({ ratio: 1 });
  await looksRight(page);

  await tabTo(page, page.getByRole('link', { name: 'Note a fill' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Note a fill' })).toBeVisible();
  await expect(page).toHaveTitle('Note a fill – Volan');
  await expect(page.getByText('Last noted: 84,000 km')).toBeVisible();
  await expect(page.getByLabel('Day')).toHaveValue('2026-12-31');
  await expect(page.getByLabel('Filled up completely')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Note the fill' })).toBeInViewport({ ratio: 1 });
  await looksRight(page);

  const kilometres = page.getByLabel('Kilometres');
  await tabTo(page, kilometres);
  await page.keyboard.type('84500');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Fuel' })).toBeFocused();
  await expect(page.getByRole('combobox', { name: 'Fuel' })).toHaveText('Petrol');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Litres')).toBeFocused();
  await page.keyboard.type('30,5');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Price in euro')).toBeFocused();
  const button = page.getByRole('button', { name: 'Note the fill' });
  const place = await button.boundingBox();
  await page.keyboard.type('41.80');
  await expect(page.getByText('Check: €1.370 per litre')).toBeVisible();
  expect(await button.boundingBox(), 'nothing moves while somebody types').toEqual(place);
  await tabTo(page, page.getByLabel('Filled up completely'));
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('I forgot to note a fill before this one')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await looksRight(page);
  await page.keyboard.press('Enter');
  await expect(page.getByText('The fill was noted.')).toBeVisible();
  await expect(row(page, '31 December 2026')).toContainText('6.1 l/100 km');
  await expect(page.getByText('2 fills')).toBeVisible();
  await looksRight(page);

  await tabTo(page, page.getByRole('link', { name: '31 December 2026' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Change a fill' })).toBeVisible();
  await expect(page.getByLabel('Litres')).toHaveValue('30.50');
  await looksRight(page);
  await tabTo(page, page.getByLabel('Litres'));
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('35');
  await page.keyboard.press('Enter');
  await expect(page.getByText('The changes are saved.')).toBeVisible();
  await expect(row(page, '31 December 2026')).toContainText('7.0 l/100 km');

  await tabTo(page, page.getByRole('link', { name: '31 December 2026' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const remove = page.getByRole('main').getByRole('button', { name: 'Delete the fill' });
  await expect(remove).toBeVisible();
  await tabTo(page, remove);
  await page.keyboard.press('Enter');
  const question = page.getByRole('dialog', { name: 'Delete this fill?' });
  await expect(question).toContainText('31 December 2026, 84,500 km. It is deleted for good');
  await looksRight(page);
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await expect(remove).toBeFocused();
  await page.keyboard.press('Enter');
  // The question takes the focus a moment after it is there, and would take it back from a faster Tab key
  await expect(question.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await tabTo(page, question.getByRole('button', { name: 'Delete the fill' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('The fill was deleted.')).toBeVisible();
  await expect(page.getByText('1 fill', { exact: true })).toBeVisible();
  await expect(row(page, '31 December 2026')).toHaveCount(0);

  await page.getByRole('link', { name: 'Back to the car' }).click();
  await expect(page.getByText('No consumption yet')).toBeVisible();
  await looksRight(page);
});

test('kilometres that do not fit are explained at the field, and everything typed is still there', async ({
  page,
  allowed,
}) => {
  allowed.push(REFUSED);
  await page.clock.setFixedTime(new Date(NOW));
  await openFuelOf(page, 'Petrol', FIRST);
  await page.getByRole('link', { name: 'Note a fill' }).click();
  await page.getByRole('button', { name: 'Note the fill' }).click();
  await expect(page.getByText('Write whole kilometres from 0 to 2,000,000, such as 84650.')).toBeVisible();
  await expect(page.getByLabel('Kilometres')).toBeFocused();
  await looksRight(page);
  await page.getByLabel('Kilometres').fill('8450');
  await page.getByLabel('Litres').fill('4.5.5');
  await page.getByLabel('Price in euro').fill('41,80');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/^\s*Write an amount from 0.001 to 1,000/)).toBeVisible();
  await expect(page.getByLabel('Litres')).toBeFocused();
  await page.getByLabel('Litres').fill('30,5');
  await page.keyboard.press('Enter');
  const text = page.getByText('This does not fit your other fills: a later day cannot have fewer kilometres.');
  await expect(text).toBeVisible();
  await expect(page.getByLabel('Kilometres')).toBeFocused();
  await expect(page.getByLabel('Kilometres')).toHaveAccessibleDescription(/This does not fit your other fills/);
  await expect(page.getByLabel('Kilometres')).toHaveValue('8450');
  await expect(page.getByLabel('Litres')).toHaveValue('30,5');
  await expect(page.getByLabel('Price in euro')).toHaveValue('41,80');
  await looksRight(page);
  await page.getByLabel('Kilometres').fill('84500');
  await expect(text).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(page.getByText('The fill was noted.')).toBeVisible();
});

test('a lost answer and a second click make one fill', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await openFuelOf(page, 'Electric');
  await expect(page.getByText('There are no fills yet. Note the next one at the pump.')).toBeVisible();
  await looksRight(page);
  await page.getByRole('link', { name: 'Note a fill' }).click();
  await page.getByLabel('Kilometres').fill('12000');
  await page.getByLabel('kWh').fill('38,2');
  await page.getByLabel('Price in euro').fill('9,55');
  await expect(page.getByText('Check: €0.250 per kWh')).toBeVisible();
  let tries = 0;
  await page.route(FILLS, async (route) => {
    if (route.request().method() !== 'POST' || ++tries > 1) return route.continue();
    await route.fetch(); // it arrives there, but nobody hears the answer
    return route.abort();
  });
  await page.getByRole('button', { name: 'Note the fill' }).click();
  await expect(page.getByText('The server does not answer.')).toBeVisible();
  await looksRight(page);
  await page.getByRole('button', { name: 'Note the fill' }).click();
  await expect(page.getByText('The fill was noted.')).toBeVisible();
  expect(tries).toBe(2);
  await expect(page.getByText('1 fill', { exact: true })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(2); // the head and the fill
  await expect(page.getByRole('row').last()).toContainText('38.20 kWh');
  await expect(page.getByRole('row').last()).toContainText('First full charge');
});

test('a new fill is there again after the sign-in ran out, and saving makes exactly one', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await page.clock.setFixedTime(new Date(NOW));
  await openFuelOf(page, 'Petrol', FIRST);
  const drafts = () => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('draft:')));
  await page.getByRole('link', { name: 'Note a fill' }).click();
  await page.getByLabel('Kilometres').fill('84300');
  await page.getByRole('combobox', { name: 'Fuel' }).click();
  await page.getByRole('option', { name: 'LPG' }).click();
  await page.getByLabel('Litres').fill('20,125');
  await page.getByLabel('Price in euro').fill('14.10');
  await page.getByLabel('Day').fill('2026-12-20');
  await page.getByLabel('Filled up completely').uncheck();
  await page.getByLabel('I forgot to note a fill before this one').check();
  const keys: (string | undefined)[] = [];
  await page.route(FILLS, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length > 1) return route.continue();
    await route.fetch(); // it arrives there, but the browser hears something else
    return route.fulfill(NOT_SIGNED_IN);
  });
  await page.getByRole('button', { name: 'Note the fill' }).click();
  await expect(page.getByText('You were signed out because the time was over.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('We kept what you typed. Check it and save.')).toBeVisible();
  await expect(page.getByLabel('Kilometres')).toHaveValue('84300');
  await expect(page.getByRole('combobox', { name: 'Fuel' })).toHaveText('LPG');
  await expect(page.getByLabel('Litres')).toHaveValue('20,125');
  await expect(page.getByLabel('Price in euro')).toHaveValue('14.10');
  await expect(page.getByLabel('Day')).toHaveValue('2026-12-20');
  await expect(page.getByLabel('Filled up completely')).not.toBeChecked();
  await expect(page.getByLabel('I forgot to note a fill before this one')).toBeChecked();
  await looksRight(page);
  expect(keys, 'nothing is sent by itself').toHaveLength(1);

  await page.getByRole('button', { name: 'Note the fill' }).click();
  await expect(page.getByText('The fill was noted.')).toBeVisible();
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  await expect(page.getByText('2 fills')).toBeVisible();
  await expect(row(page, '20 December 2026')).toContainText('LPG');
  expect(await drafts()).toEqual([]);

  await page.getByRole('link', { name: '20 December 2026' }).click();
  await page.getByLabel('Litres').fill('21');
  expect(await drafts(), 'a known fill keeps no draft').toEqual([]);
  await page.reload();
  await expect(page.getByLabel('Litres')).toHaveValue('20.125');
});

test('fills that cannot be read are no missing fills, and a slow answer says so', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await openFuelOf(page, 'Petrol', FIRST);
  let arrives = (): void => undefined;
  const coming = new Promise<void>((done) => (arrives = done));
  let broken = true;
  await page.route(FILLS, async (route) => {
    if (!broken) return route.continue();
    await coming;
    return route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: '{"code":"SYSTEM_UNAVAILABLE"}',
    });
  });
  await page.reload();
  await expect(page.getByText('Loading the fills')).toBeVisible();
  await expect(page.getByText(/no fills/)).toHaveCount(0);
  await looksRight(page);
  arrives();
  await expect(page.getByRole('alert')).toContainText('not available right now');
  await expect(page.getByText(/no fills/)).toHaveCount(0);
  await looksRight(page);
  broken = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(row(page, '1 December 2026')).toBeVisible();
});

test('the fills of an archived car can only be read', async ({ page }) => {
  await openFuelOf(page, 'CNG', { ...FIRST, amountMilli: 12_300 });
  await page.getByRole('link', { name: 'Back to the car' }).click();
  await page.getByRole('button', { name: 'Archive the car' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive the car' }).click();
  await expect(page.getByText('The car is archived.')).toBeVisible();
  await page.getByRole('link', { name: 'Fuel and consumption' }).click();
  await expect(row(page, '1 December 2026')).toContainText('12.30 kg');
  await expect(page.getByRole('table').getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Note a fill' })).toHaveCount(0);
  await looksRight(page);
});

test('newest first, twenty at a time, in Bulgarian and with the largest numbers', async ({ page }) => {
  await openFuelOf(page, 'Electric');
  const fills = Array.from({ length: 150 }, (_, i) => ({
    fillId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    filledOn: new Date(Date.UTC(2026, 11, 30 - i)).toISOString().slice(0, 10),
    odometerKm: 2_000_000 - i,
    fuel: i % 2 ? 'ELECTRIC' : 'CNG',
    amountMilli: 999_999,
    totalCents: 10_000_000,
    full: i % 3 !== 0,
    missedBefore: i % 5 === 0,
    ...(i % 3 === 1 && { consumptionPer100Km: 9_999_900 }),
  }));
  await page.route(FILLS, (route) => {
    const { searchParams } = new URL(route.request().url());
    const from = Number(searchParams.get('after') ?? 0);
    const to = from + Number(searchParams.get('size'));
    return route.fulfill({ json: { fills: fills.slice(from, to), ...(to < 150 && { nextAfter: String(to) }) } });
  });
  await page.reload();
  await chooseLanguage(page, 'Български');
  await expect(page.getByText('20 зареждания', { exact: true })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(21);
  await expect(page.getByRole('row').nth(1)).toContainText('30 декември 2026');
  await expect(page.getByRole('row').nth(2)).toContainText('29 декември 2026');
  // The consumption is seen without moving anything, also a hundred times what any car needs
  const frame = page.locator('.table-frame');
  expect(await frame.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Покажи още' }).click();
  await expect(page.getByText('40 зареждания', { exact: true })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(41);
  await looksRight(page);

  await page.getByRole('link', { name: 'Запиши зареждане' }).click();
  await expect(page.getByLabel('Килограми')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Запиши зареждането' })).toBeInViewport({ ratio: 1 });
  await page.getByLabel('Килограми').fill('?');
  await page.getByRole('button', { name: 'Запиши зареждането' }).click();
  await expect(page.getByText('Напишете цели километри от 0 до 2 000 000, например 84650.')).toBeVisible();
  await looksRight(page);
});
