import { expect, type Page } from '@playwright/test';
import { expectWholeNames, looksRight, signIn, tabTo, test } from './pages';

const EXPENSES = '**/garage/v1/cars/*/expenses**';
/** A browser reports every refused answer, and these tests ask for them. */
const REFUSED = /Failed to load resource/;
const NOT_SIGNED_IN = { status: 401, contentType: 'application/problem+json', body: '{"code":"NOT_SIGNED_IN"}' };
const NOW = '2026-12-31T12:00:00+02:00';
/** Steps that also reach what stands behind everything else. */
const PAST_THE_PAGE = 40;
const TITLE = 'New "front" <b>brakes</b>';

interface Said {
  kind: string;
  spentOn: string;
  totalCents: number;
  title: string;
  odometerKm?: number;
  workshop?: string;
  note?: string;
}

const REPAIR: Said = {
  ...{ kind: 'REPAIR', spentOn: '2026-11-19', totalCents: 24_000, title: TITLE },
  ...{ odometerKm: 82_190, workshop: 'Example Garage' },
};
const PARKING: Said = { kind: 'PARKING', spentOn: '2026-12-08', totalCents: 200, title: 'Parking in the centre' };

/** A new car of Ben with these expenses, and the list of all of them is open. */
async function openExpensesOf(page: Page, ...expenses: Said[]): Promise<void> {
  const name = `Car with expenses ${crypto.randomUUID().slice(0, 8)}`;
  let token = '';
  page.on('request', (request) => {
    if (request.url().includes('/garage/')) token = request.headers()['authorization'] ?? token;
  });
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByText('No fills noted yet')).toBeVisible();
  const carId = new URL(page.url()).pathname.split('/').at(-1);
  for (const data of expenses) {
    const added = await page.request.post(`/garage/v1/cars/${carId}/expenses`, {
      data,
      headers: { Authorization: token, 'Idempotency-Key': crypto.randomUUID() },
    });
    expect(added.status()).toBe(201);
  }
  await page.getByRole('link', { name: 'Expenses and service history' }).click();
  await expect(page.getByRole('heading', { name: 'Expenses and service history' })).toBeVisible();
  await expect(page.getByText(name)).toBeVisible();
}

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const row = (page: Page, title: string) => page.getByRole('row').filter({ hasText: title });
const chosen = (page: Page) => page.getByRole('navigation', { name: 'What is shown' }).locator('[aria-current=page]');

async function choose(page: Page, kind: string): Promise<void> {
  await page.getByRole('combobox', { name: 'Kind' }).click();
  await page.getByRole('option', { name: kind }).click();
}

test('a repair is noted, seen in both lists, corrected and deleted, with the keyboard alone', async ({ page }) => {
  test.slow(); // looks at every state, light and dark
  await page.clock.setFixedTime(new Date(NOW));
  await openExpensesOf(page, PARKING);
  await expect(page).toHaveTitle('Expenses and service history – volan');
  await expect(link(page, 'Note an expense')).toBeInViewport({ ratio: 1 });
  await tabTo(page, link(page, 'Service history'));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Nothing is here yet. Note maintenance, a repair or tyres')).toBeVisible();
  await expect(link(page, 'Service history'), 'the choice keeps the focus').toBeFocused();
  await looksRight(page);

  await tabTo(page, link(page, 'Note an expense'), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(page).toHaveTitle('Note an expense – volan');
  const kind = page.getByRole('combobox', { name: 'Kind' });
  await expect(kind).toBeVisible();
  await expectWholeNames(page);
  await looksRight(page);
  await tabTo(page, kind);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(8);
  await looksRight(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(kind).toHaveText('Repair');
  await expect(kind).toBeFocused();
  // The Tab key follows what is seen: workshop and kilometres come first for a repair
  for (const [name, text] of [
    ['What it was for', TITLE],
    ['Workshop (optional)', 'Example Garage'],
    ['Kilometres (optional)', '84650'],
    ['Price in euro', '240,00'],
  ] as const) {
    await page.keyboard.press('Tab');
    await expect(page.getByLabel(name)).toBeFocused();
    await page.keyboard.type(text);
  }
  await expect(page.getByLabel('Day')).toHaveValue('2026-12-31');
  await expectWholeNames(page);
  await looksRight(page);
  await page.keyboard.press('Enter');
  await expect(page.getByText('The expense was noted.')).toBeVisible();
  await expect(chosen(page)).toHaveText('Service history');
  await expect(row(page, TITLE)).toContainText('€240.00');
  await expect(page.getByText('1 expense', { exact: true })).toBeVisible();
  await looksRight(page);
  await tabTo(page, link(page, 'All'), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(row(page, 'Parking in the centre')).toBeVisible();
  await expect(row(page, TITLE)).toContainText('84,650 km');
  await expect(row(page, TITLE)).toContainText('Example Garage');
  await expect(row(page, 'December 2026').first()).toContainText('Sum: €242.00');
  await looksRight(page);

  await tabTo(page, link(page, TITLE), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Change an expense' })).toBeVisible();
  await expect(page.getByLabel('What it was for')).toHaveValue(TITLE);
  await looksRight(page);
  await tabTo(page, page.getByLabel('Price in euro'), PAST_THE_PAGE);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('250');
  await page.keyboard.press('Enter');
  await expect(page.getByText('The changes are saved.')).toBeVisible();
  await expect(row(page, TITLE)).toContainText('€250.00');

  await tabTo(page, link(page, TITLE), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const remove = page.getByRole('main').getByRole('button', { name: 'Delete the expense' });
  await expect(remove).toBeVisible();
  await tabTo(page, remove, PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const question = page.getByRole('dialog', { name: 'Delete this expense?' });
  await expect(question).toContainText(`${TITLE}, 31 December 2026, €250.00. It is deleted for good`);
  await looksRight(page);
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await expect(remove).toBeFocused();
  await page.keyboard.press('Enter');
  // The question takes the focus a moment after it is there, and would take it back from a faster Tab key
  await expect(question.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await tabTo(page, question.getByRole('button', { name: 'Delete the expense' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('The expense was deleted.')).toBeVisible();
  await expect(row(page, TITLE)).toHaveCount(0);
  await expect(page.getByText('1 expense', { exact: true })).toBeVisible();
});

test('a parking ticket noted from the service history is only in the list of all, and is seen there', async ({
  page,
}) => {
  await openExpensesOf(page, REPAIR);
  await link(page, 'Service history').click();
  await expect(row(page, TITLE)).toBeVisible();
  await link(page, 'Note an expense').click();
  await choose(page, 'Parking');
  await page.getByLabel('What it was for').fill('Blue zone');
  await page.getByLabel('Price in euro').fill('2');
  await page.getByRole('button', { name: 'Note the expense' }).click();
  await expect(page.getByText('The expense was noted.')).toBeVisible();
  await expect(chosen(page)).toHaveText('All');
  await expect(row(page, 'Blue zone')).toContainText('€2.00');
  await expect(row(page, TITLE)).toBeVisible();
  await link(page, 'Service history').click();
  await expect(row(page, TITLE)).toBeVisible();
  await expect(row(page, 'Blue zone')).toHaveCount(0);
});

test('the address keeps the choice: after a reload, and with the back button', async ({ page }) => {
  await openExpensesOf(page, REPAIR, PARKING);
  await expect(chosen(page)).toHaveText('All');
  await link(page, 'Service history').click();
  await expect(row(page, PARKING.title)).toHaveCount(0);
  await expect(row(page, TITLE)).toBeVisible();
  expect(new URL(page.url()).search).toBe('?show=history');
  await link(page, TITLE).click();
  await expect(page.getByLabel('What it was for')).toHaveValue(TITLE);
  await page.goBack();
  await expect(chosen(page)).toHaveText('Service history');
  await expect(row(page, TITLE)).toBeVisible();
  await expect(row(page, PARKING.title)).toHaveCount(0);
  await page.goBack();
  await expect(chosen(page)).toHaveText('All');
  await expect(row(page, PARKING.title)).toBeVisible();
  await page.goForward();
  await expect(chosen(page)).toHaveText('Service history');
  await expect(row(page, PARKING.title)).toHaveCount(0);

  await page.reload();
  await expect(row(page, TITLE)).toBeVisible();
  await expect(chosen(page)).toHaveText('Service history');
  await expect(row(page, PARKING.title)).toHaveCount(0);
});

test('a slow answer for all does not replace the service history', async ({ page }) => {
  await openExpensesOf(page, REPAIR, PARKING);
  await expect(row(page, PARKING.title)).toBeVisible();
  let arrives = (): void => undefined;
  const coming = new Promise<void>((done) => (arrives = done));
  const answered: string[] = [];
  await page.route(EXPENSES, async (route) => {
    if (route.request().url().includes('history=false')) await coming;
    await route.continue().catch(() => undefined); // the page may have given it up
    answered.push(route.request().url());
  });
  await page.reload();
  await expect(page.getByText('Loading the expenses')).toBeVisible();
  await looksRight(page);
  await link(page, 'Service history').click();
  await expect(row(page, TITLE)).toBeVisible();
  arrives();
  await expect.poll(() => answered.length).toBe(2);
  await expect(chosen(page)).toHaveText('Service history');
  await expect(row(page, TITLE)).toBeVisible();
  await expect(row(page, PARKING.title)).toHaveCount(0);
});

test('a new expense is there again after the sign-in ran out, and saving makes exactly one', async ({
  page,
  allowed,
}) => {
  allowed.push(REFUSED);
  await page.clock.setFixedTime(new Date(NOW));
  await openExpensesOf(page);
  await expect(page.getByText('There are no expenses yet.')).toBeVisible();
  await looksRight(page);
  const drafts = () => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('draft:')));
  await link(page, 'Note an expense').click();
  await choose(page, 'Tyres');
  const typed = [
    ['What it was for', 'Winter tyres fitted'],
    ['Workshop (optional)', 'Example Tyres'],
    ['Kilometres (optional)', '82900'],
    ['Price in euro', '48,50'],
    ['Day', '2026-12-03'],
    ['Note (optional)', 'Look at the brakes\nnext time'],
  ] as const;
  for (const [name, text] of typed) await page.getByLabel(name).fill(text);
  const keys: (string | undefined)[] = [];
  await page.route(EXPENSES, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length > 1) return route.continue();
    await route.fetch(); // it arrives there, but the browser hears something else
    return route.fulfill(NOT_SIGNED_IN);
  });
  await page.getByRole('button', { name: 'Note the expense' }).click();
  await expect(page.getByText('You were signed out because the time was over.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('We kept what you typed. Check it and save.')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Kind' })).toHaveText('Tyres');
  for (const [name, text] of typed) await expect(page.getByLabel(name)).toHaveValue(text);
  await looksRight(page);
  expect(keys, 'nothing is sent by itself').toHaveLength(1);

  await page.getByRole('button', { name: 'Note the expense' }).click();
  await expect(page.getByText('The expense was noted.')).toBeVisible();
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  await expect(page.getByText('1 expense', { exact: true })).toBeVisible();
  expect(await drafts()).toEqual([]);

  await link(page, 'Winter tyres fitted').click();
  await page.getByLabel('Price in euro').fill('50');
  expect(await drafts(), 'a known expense keeps no draft').toEqual([]);
  await page.reload();
  await expect(page.getByLabel('Price in euro')).toHaveValue('48.50');
});

test('what is missing is explained at the field, and a failure does not look empty', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await openExpensesOf(page, REPAIR);
  await link(page, 'Note an expense').click();
  await page.getByRole('button', { name: 'Note the expense' }).click();
  await expect(page.getByText('Choose what kind of expense it is.')).toBeVisible();
  await expect(page.getByText('Write what it was for.')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Kind' })).toBeFocused();
  await looksRight(page);
  let broken = true;
  await page.route(EXPENSES, (route) =>
    broken
      ? route.fulfill({
          status: 503,
          contentType: 'application/problem+json',
          body: '{"code":"SYSTEM_UNAVAILABLE"}',
        })
      : route.continue(),
  );
  await link(page, 'Back to the expenses').click();
  await expect(page.getByRole('alert')).toContainText('not available right now');
  await expect(page.getByText(/no expenses|Nothing is here/)).toHaveCount(0);
  await looksRight(page);
  const refused = page.waitForResponse((r) => r.url().includes('history=true'));
  await link(page, 'Service history').click();
  await refused; // until then the alert of the list before can still be there
  await expect(chosen(page)).toHaveText('Service history');
  await expect(page.getByRole('alert')).toContainText('not available right now');
  broken = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(row(page, TITLE)).toBeVisible();
});

test('the expenses of an archived car can only be read', async ({ page }) => {
  await openExpensesOf(page, { ...REPAIR, note: 'The coupling is next' });
  await link(page, 'Back to the car').click();
  await page.getByRole('button', { name: 'Archive the car' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive the car' }).click();
  await expect(page.getByText('The car is archived.')).toBeVisible();
  await link(page, 'Expenses and service history').click();
  await expect(row(page, TITLE)).toContainText('The coupling is next');
  await expect(page.getByRole('table').getByRole('link')).toHaveCount(0);
  await expect(link(page, 'Note an expense')).toHaveCount(0);
  await looksRight(page);
});

test('twenty at a time, in Bulgarian and with the longest words and largest numbers', async ({ page }) => {
  await openExpensesOf(page);
  const expenses = Array.from({ length: 150 }, (_, i) => ({
    expenseId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    kind: i % 2 ? 'TOLL' : 'MAINTENANCE',
    spentOn: new Date(Date.UTC(2026, 11, 30 - i)).toISOString().slice(0, 10),
    totalCents: 100_000_000,
    title: i % 3 ? `Expense ${i}` : 'W'.repeat(100),
    odometerKm: 2_000_000 - i,
    ...(i % 4 === 0 && { workshop: 'M'.repeat(80), note: 'W'.repeat(1000) }),
  }));
  await page.route(EXPENSES, (route) => {
    const { searchParams } = new URL(route.request().url());
    const from = Number(searchParams.get('after') ?? 0);
    const to = from + Number(searchParams.get('size'));
    return route.fulfill({ json: { expenses: expenses.slice(from, to), ...(to < 150 && { nextAfter: String(to) }) } });
  });
  await page.reload();
  await page.getByLabel('Language').selectOption('Български');
  await expect(page.getByText('20 разхода', { exact: true })).toBeVisible();
  await expect(row(page, 'декември 2026 г.').first()).toContainText('Още не се вижда целият');
  // The price is seen without moving anything
  const frame = page.locator('.table-frame');
  expect(await frame.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Покажи още' }).click();
  await expect(page.getByText('40 разхода', { exact: true })).toBeVisible();
  await expect(row(page, 'декември 2026 г.').first()).toContainText('Общо: 30 000 000,00 €');
  expect(await frame.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await looksRight(page);

  await link(page, 'Запиши разход').click();
  await expect(page.getByRole('combobox', { name: 'Вид' })).toBeVisible();
  await expectWholeNames(page);
  await page.getByRole('button', { name: 'Запиши разхода' }).click();
  await expect(page.getByText('Изберете вида на разхода.')).toBeVisible();
  await looksRight(page);
});
