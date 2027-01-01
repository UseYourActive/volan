import { expect, type Locator, type Page } from '@playwright/test';
import { chooseLanguage, expectWholeNames, looksRight, signIn, tabTo, test } from './pages';

const PAPERS = '**/garage/v1/cars/*/papers**';
/** A browser reports every refused answer, and these tests ask for them. */
const REFUSED = /Failed to load resource/;
const NOT_SIGNED_IN = { status: 401, contentType: 'application/problem+json', body: '{"code":"NOT_SIGNED_IN"}' };
/** Steps that also reach what stands behind all the papers. */
const PAST_THE_PAGE = 30;

interface Said {
  kind: string;
  validFrom: string;
  validUntil: string;
  priceCents?: number;
  note?: string;
  vignette?: { sort: string };
  insurance?: { payments: { dueOn: string; paid: boolean }[] };
}

/** A new car of Ben with these papers, and its page is open. The papers go to the played service as the client sends them. */
async function openCarWith(page: Page, ...papers: Said[]): Promise<void> {
  const name = `Car with papers ${crypto.randomUUID().slice(0, 8)}`;
  let token = '';
  page.on('request', (request) => {
    if (request.url().includes('/garage/')) token = request.headers()['authorization'] ?? token;
  });
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByText('There are no papers yet.')).toBeVisible();
  if (!papers.length) return;
  const carId = new URL(page.url()).pathname.split('/').at(-1);
  for (const data of papers) {
    const added = await page.request.post(`/garage/v1/cars/${carId}/papers`, {
      data,
      headers: { Authorization: token, 'Idempotency-Key': crypto.randomUUID() },
    });
    expect(added.status()).toBe(201);
  }
  await page.reload();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(4);
}

/** The whole of it can be seen: on a phone the menu lies over the lower edge of the screen. */
async function expectAboveTheMenu(place: Locator): Promise<void> {
  await expect(place).toBeInViewport({ ratio: 1 });
  const covered = await place.evaluate((element) => {
    const { left, right, bottom } = element.getBoundingClientRect();
    return !element.contains(document.elementFromPoint((left + right) / 2, bottom - 2));
  });
  expect(covered, 'the menu covers it').toBe(false);
}

/** With the keyboard. */
async function openMore(page: Page): Promise<void> {
  await tabTo(page, page.getByText('More', { exact: true }));
  await page.keyboard.press('Enter');
}

const row = (page: Page, kind: string) =>
  page.getByRole('region', { name: 'Papers' }).getByRole('listitem').filter({ hasText: kind });
const INSURANCE = { kind: 'INSURANCE', validFrom: '2026-04-01', validUntil: '2027-03-31' };

test('somebody adds, renews, corrects and deletes a paper, with the keyboard alone', async ({ page }) => {
  test.slow(); // looks at every state, light and dark
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00+02:00'));
  await openCarWith(page);
  await looksRight(page);
  await tabTo(page, page.getByRole('link', { name: 'Add an insurance' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Add an insurance' })).toBeVisible();
  await expect(page).toHaveTitle('Add an insurance – Volan');
  await expect(page.getByLabel('First day')).toHaveValue('2026-12-31');
  await expect(page.getByText('It ends on 30 December 2027.')).toBeVisible();
  await expectAboveTheMenu(page.getByRole('button', { name: 'Add the paper' }));
  await looksRight(page);

  await expect(page.getByLabel('Kind')).toHaveCount(0);
  await tabTo(page, page.getByLabel('First day'));
  await page.keyboard.type('04042026'); // the same in every order of day and month
  await expect(page.getByLabel('First day')).toHaveValue('2026-04-04');
  await expect(page.getByText('It ends on 3 April 2027.')).toBeVisible();
  await expectWholeNames(page);
  await tabTo(page, page.getByRole('textbox', { name: 'Price in euro (optional)', exact: true }));
  await page.keyboard.type('250,00');
  await openMore(page);
  await expect(page.getByLabel('Last day')).toHaveValue('2027-04-03');
  await tabTo(page, page.getByLabel('Note'));
  await expect(page.getByRole('textbox', { name: 'Note (optional)', exact: true })).toBeFocused();
  await page.keyboard.type('Paid in');
  await page.keyboard.press('Enter'); // a new line, nothing is sent
  await page.keyboard.type('two parts');
  await looksRight(page);
  await tabTo(page, page.getByRole('button', { name: 'Add the paper' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(page.getByText('The paper was added.')).toBeVisible();
  await expect(row(page, 'Insurance')).toContainText('Ends in 93 days, on 3 April 2027');
  await expect(row(page, 'Insurance')).toContainText('€250.00 · Paid in');
  await looksRight(page);

  await tabTo(page, page.getByRole('link', { name: 'Renew the insurance' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Renew the insurance' })).toBeVisible();
  await expect(page).toHaveTitle('Renew the insurance – Volan');
  await expect(page.getByLabel('First day')).toHaveValue('2027-04-04');
  await expect(page.getByText('It ends on 3 April 2028.')).toBeVisible();
  await tabTo(page, page.getByRole('button', { name: 'Add the paper' }));
  await page.keyboard.press('Enter');
  await expect(row(page, 'Insurance')).toContainText('Begins on 4 April 2027');
  const earlier = page.getByText('Earlier papers (1)');
  await tabTo(page, earlier, PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const old = page.getByRole('link', { name: 'Insurance, 4 April 2026 to 3 April 2027' });
  await expect(old).toBeVisible();
  await looksRight(page);

  await tabTo(page, old);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Change the insurance' })).toBeVisible();
  await expect(page.getByLabel('Price in euro')).toHaveValue('250.00');
  await expect(page.getByLabel('Note')).toHaveValue('Paid in\ntwo parts');
  await looksRight(page);
  await tabTo(page, page.getByLabel('Price in euro'), PAST_THE_PAGE);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('240');
  await page.keyboard.press('Enter');
  await expect(page.getByText('The changes are saved.')).toBeVisible();
  await page.getByText('Earlier papers (1)').click();
  await expect(page.getByRole('cell', { name: '€240.00' })).toBeVisible();

  await tabTo(page, old, PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const remove = page.getByRole('main').getByRole('button', { name: 'Delete the paper' });
  await tabTo(page, remove, PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const question = page.getByRole('dialog', { name: 'Delete this paper?' });
  await expect(question).toContainText('Insurance, 4 April 2026 to 3 April 2027. It is deleted for good');
  await looksRight(page);
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await expect(remove).toBeFocused();
  await page.keyboard.press('Enter');
  // The question takes the focus a moment after it is there, and would take it back from a faster Tab key
  await expect(question.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await tabTo(page, question.getByRole('button', { name: 'Delete the paper' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('The paper was deleted.')).toBeVisible();
  await expect(row(page, 'Insurance')).toContainText('3 April 2028');
  await expect(page.getByText('Earlier papers')).toBeHidden();
});

for (const time of ['00:30', '23:30'])
  test(`at ${time} in Sofia today, tomorrow and yesterday are the days of Sofia`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`2026-12-31T${time}:00+02:00`));
    await openCarWith(
      page,
      { kind: 'INSURANCE', validFrom: '2026-01-01', validUntil: '2026-12-31' },
      { kind: 'INSPECTION', validFrom: '2026-01-02', validUntil: '2027-01-01' },
      { kind: 'VIGNETTE', validFrom: '2025-12-31', validUntil: '2026-12-30' },
    );
    await expect(row(page, 'Insurance')).toContainText('Ends today, on 31 December 2026');
    await expect(row(page, 'Inspection')).toContainText('Ends tomorrow, on 1 January 2027');
    await expect(row(page, 'Vignette')).toContainText('Ended yesterday, on 30 December 2026');
    await row(page, 'Tax').getByRole('link').click();
    await expect(page.getByLabel('Year', { exact: true })).toHaveValue('2026');
  });

test('an end before the beginning is explained at the field, before anything is sent', async ({ page }) => {
  await openCarWith(page, INSURANCE);
  await page.getByRole('link', { name: 'Renew the insurance' }).click();
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/garage/')) sent.push(request.url());
  });
  await page.getByText('More', { exact: true }).click();
  await page.getByLabel('Last day').fill('2027-03-31');
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByText('Choose 1 April 2027 or a later day.')).toBeVisible();
  await expect(page.getByLabel('Last day')).toBeFocused();
  await looksRight(page);
  expect(sent).toEqual([]);
});

test('papers that cannot be read are no missing papers, and the car stays', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await openCarWith(page, INSURANCE);
  let arrives = (): void => undefined;
  const coming = new Promise<void>((done) => (arrives = done));
  let broken = true;
  await page.route(PAPERS, async (route) => {
    if (!broken) return route.continue();
    await coming;
    return route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: '{"code":"SYSTEM_UNAVAILABLE"}',
    });
  });
  await page.reload();
  await expect(page.getByText('Loading the papers')).toBeVisible();
  // In the place of the number, without scrolling, and a screen reader hears only that of the papers
  await expectAboveTheMenu(page.getByText('Looking up what ends next'));
  const heard = await page.getByRole('main').ariaSnapshot();
  expect(heard.match(/^\s*- status.*Loading the papers/gm)).toHaveLength(1);
  expect(heard).not.toContain('Looking up what ends next');
  await expect(page.getByText(/no papers|Not added yet/)).toHaveCount(0);
  await looksRight(page);
  arrives();
  await expect(page.getByRole('region', { name: 'Papers' }).getByRole('alert')).toContainText(
    'not available right now',
  );
  await expect(page.getByText(/no papers|Not added yet/)).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Change the car' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Archive the car' })).toBeVisible();
  await looksRight(page);
  broken = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(row(page, 'Insurance')).toContainText('31 March 2027');
});

/** The boxes of the names on the line of twelve months, from left to right and as drawn. */
const namesOnTheLine = (page: Page) =>
  page.locator('app-year-line text.name').evaluateAll((all) =>
    all.map((text) => {
      const { left, right, top, bottom } = text.getBoundingClientRect();
      return { name: text.textContent.trim(), left, right, top, bottom };
    }),
  );

/** Every name is inside the window, and none touches another one. */
async function expectReadable(page: Page, count: number): Promise<void> {
  const boxes = await namesOnTheLine(page);
  expect(boxes).toHaveLength(count);
  const width = page.viewportSize()?.width ?? 0;
  for (const [i, one] of boxes.entries()) {
    expect(one.left, one.name).toBeGreaterThanOrEqual(0);
    expect(one.right, one.name).toBeLessThanOrEqual(width);
    for (const other of boxes.slice(i + 1)) {
      const apart =
        one.right <= other.left || other.right <= one.left || one.bottom <= other.top || other.bottom <= one.top;
      expect(apart, `${one.name} and ${other.name}`).toBe(true);
    }
  }
}

const KINDS = ['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX'];
const endingOn = (...days: string[]) =>
  days.map((validUntil, i) => ({ kind: KINDS[i] ?? '', validFrom: '2026-01-01', validUntil }));
const WEEKS = {
  'over the change of the year': ['2026-12-31', '2027-01-02', '2027-01-05', '2027-01-06'],
  'in the middle of the line': ['2027-06-28', '2027-07-01', '2027-07-01', '2027-07-04'],
  'at the end of the line': ['2027-12-25', '2027-12-29', '2027-12-30', '2027-12-31'],
  'that has passed': ['2026-12-24', '2026-12-25', '2026-12-28', '2026-12-30'],
};
for (const [week, days] of Object.entries(WEEKS))
  test(`four papers within one week ${week} can all be read on the line, in Bulgarian`, async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-31T12:00:00+02:00'));
    await openCarWith(page, ...endingOn(...days));
    await chooseLanguage(page, 'Български');
    await expect(page.getByRole('heading', { name: 'Документи' })).toBeVisible();
    await expectReadable(page, 4);
    await looksRight(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await expectReadable(page, 4);
    const wider = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(wider, 'the page can be moved sideways').toBeLessThanOrEqual(0);
  });

test('the page begins with what ends next, and a screen reader hears each paper once, from its row', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00+02:00'));
  await openCarWith(page, ...endingOn('2027-01-12', '2027-01-12', '2028-02-01'));
  await expect(page.getByText('12 days', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Ends soon', { exact: true })).toBeVisible();
  const boxes = await namesOnTheLine(page);
  expect(boxes.map(({ name }) => name).sort()).toEqual(['Inspection 12 Jan', 'Insurance 12 Jan']);
  expect(boxes[0]?.left).toBe(boxes[1]?.left);
  await expectReadable(page, 2);
  const heard = await page.getByRole('main').ariaSnapshot();
  expect(heard.match(/12 January 2027/g)).toHaveLength(2); // the insurance and the inspection
  expect(heard.match(/1 February 2028/g)).toHaveLength(1);
  expect(heard).not.toMatch(/12 Jan\b/);
});

test('somebody goes from one car to another with the keyboard alone', async ({ page }) => {
  await openCarWith(page);
  const choice = page.getByRole('navigation', { name: 'Your cars' });
  const other = choice.locator('a:not([aria-current])').first();
  const name = (await other.textContent()) ?? '';
  await tabTo(page, other);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name.trim());
  await expect(choice.locator('[aria-current=page]')).toHaveText(name.trim());
});

test('an archived car shows its papers, and nothing to change them with', async ({ page }) => {
  await openCarWith(
    page,
    { kind: 'INSURANCE', validFrom: '2025-04-01', validUntil: '2026-03-31' },
    { ...INSURANCE, note: 'n'.repeat(200) },
  );
  await page.getByRole('button', { name: 'Archive the car' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive the car' }).click();
  await expect(page.getByText('The car is archived.')).toBeVisible();
  const papers = page.getByRole('region', { name: 'Papers' });
  await expect(papers.getByRole('listitem')).toHaveCount(1);
  await expect(papers).toContainText('31 March 2027');
  await papers.getByText('Earlier papers (1)').click();
  await expect(papers.getByRole('cell', { name: 'Insurance, 1 April 2025 to 31 March 2026' })).toBeVisible();
  await expect(papers.getByRole('link')).toHaveCount(0);
  await expect(papers.getByRole('button')).toHaveCount(0);
  await looksRight(page);
});

test('a new paper is there again after the sign-in ran out, and saving makes exactly one', async ({
  page,
  allowed,
}) => {
  allowed.push(REFUSED);
  await openCarWith(page, INSURANCE);
  const drafts = () => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('draft:')));
  await page.getByRole('link', { name: 'Renew the insurance' }).click();
  await page.getByText('More', { exact: true }).click();
  await page.getByLabel('Last day').fill('2027-09-30');
  await page.getByLabel('Price in euro').fill('125.50');
  await page.getByLabel('Note').fill('Half a year');
  const keys: (string | undefined)[] = [];
  await page.route(PAPERS, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length > 1) return route.continue();
    await route.fetch(); // it arrives there, but the browser hears something else
    return route.fulfill(NOT_SIGNED_IN);
  });
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByText('You were signed out because the time was over.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('We kept what you typed. Check it and save.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Renew the insurance' })).toBeVisible();
  await expect(page.getByLabel('First day')).toHaveValue('2027-04-01');
  await expect(page.getByLabel('Last day')).toHaveValue('2027-09-30');
  await expect(page.getByLabel('Price in euro')).toHaveValue('125.50');
  await expect(page.getByLabel('Note')).toHaveValue('Half a year');
  await looksRight(page);
  expect(keys, 'nothing is sent by itself').toHaveLength(1);

  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByText('The paper was added.')).toBeVisible();
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  await expect(row(page, 'Insurance')).toContainText('30 September 2027');
  await page.getByText('Earlier papers (1)').click();
  await expect(page.getByRole('row')).toHaveCount(2); // the head and the paper from before
  expect(await drafts()).toEqual([]);

  await page.getByRole('link', { name: 'Insurance', exact: true }).click();
  await expect(page.getByLabel('Note')).toHaveValue('Half a year');
  await page.getByLabel('Note').fill('Changed');
  expect(await drafts(), 'a known paper keeps no draft').toEqual([]);
  await page.reload();
  await expect(page.getByLabel('Note')).toHaveValue('Half a year');
});

test('a car with a hundred and fifty papers in Bulgarian', async ({ page }) => {
  await openCarWith(page);
  const papers = Array.from({ length: 150 }, (_, i) => ({
    paperId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    kind: 'INSPECTION',
    validFrom: '2026-01-01',
    validUntil: '2026-12-31',
    priceCents: 10_000_000,
    note: 'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerk'.repeat(3),
    current: i === 0,
  }));
  await page.route(PAPERS, (route) => {
    const after = new URL(route.request().url()).searchParams.get('after');
    const json = after ? { papers: papers.slice(100) } : { papers: papers.slice(0, 100), nextAfter: '2026-12-31_51' };
    return route.fulfill({ json });
  });
  await page.reload();
  await chooseLanguage(page, 'Български');
  await page.getByText('Предишни документи (149)').click();
  await expect(page.getByText('20 документа')).toBeVisible();
  await page.getByRole('button', { name: 'Покажи още' }).click();
  await expect(page.getByText('40 документа')).toBeVisible();
  await looksRight(page);
  await page.getByRole('link', { name: 'Поднови прегледа' }).click();
  await page.getByText('Минал', { exact: true }).click();
  await page.getByText('Още', { exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Цена в евро (по желание)', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Бележка (по желание)', exact: true })).toBeVisible();
  await expectWholeNames(page);
  await page.getByLabel('Следващ преглед до').fill('2026-12-01');
  await page.getByLabel('Цена в евро').fill('?');
  await page.getByRole('button', { name: 'Добави документа' }).click();
  await expect(page.getByText(/Изберете .* или по-късен ден\./)).toBeVisible();
  await looksRight(page);
});

test('somebody adds a vignette with one choice and renews it, with the keyboard alone', async ({ page }) => {
  test.slow(); // looks at every state, light and dark
  await page.clock.setFixedTime(new Date('2027-03-10T12:00:00+02:00')); // a Wednesday
  await openCarWith(page);
  await tabTo(page, page.getByRole('link', { name: 'Add a vignette' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Add a vignette' })).toBeVisible();
  const add = page.getByRole('button', { name: 'Add the paper' });
  await expect(add).toBeInViewport({ ratio: 1 });
  await looksRight(page);
  await page.getByRole('radio', { name: 'Day', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByLabel('Hour (optional)')).toBeVisible();
  await expect(add).toBeInViewport({ ratio: 1 });
  await expectWholeNames(page);
  await looksRight(page);

  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Weekend' })).toBeChecked();
  await expect(page.getByLabel('First day')).toHaveValue('2027-03-12');
  await expect(page.getByText('begins on a Friday: this one on 12 March 2027')).toBeVisible();
  await looksRight(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Month' })).toBeChecked();
  await expect(page.getByLabel('First day')).toHaveValue('2027-03-10');
  await expect(page.getByLabel('Last day')).toHaveValue('2027-04-09');
  await expect(page.getByLabel('Price in euro')).toHaveValue('19.90');
  await tabTo(page, page.getByText('More', { exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Note')).toBeVisible();
  await looksRight(page);
  await tabTo(page, add);
  await page.keyboard.press('Enter');
  await expect(page.getByText('The paper was added.')).toBeVisible();
  await expect(row(page, 'Vignette')).toContainText('Ends in 30 days, on 9 April 2027');
  await expect(row(page, 'Vignette')).toContainText('Month · €19.90');

  await tabTo(page, page.getByRole('link', { name: 'Renew the vignette' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Renew the vignette' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Month' })).toBeChecked();
  await expect(page.getByLabel('First day')).toHaveValue('2027-04-10');
  await expect(page.getByLabel('Last day')).toHaveValue('2027-05-09');
});

test('somebody adds an inspection, with the keyboard alone', async ({ page }) => {
  test.slow(); // looks at every state, light and dark
  await page.clock.setFixedTime(new Date('2027-03-10T12:00:00+02:00'));
  await openCarWith(page);
  await tabTo(page, page.getByRole('link', { name: 'Add an inspection' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const add = page.getByRole('button', { name: 'Add the paper' });
  await expect(page.getByText('Add the year of the car')).toBeVisible();
  await expect(add).toBeInViewport({ ratio: 1 });
  await looksRight(page);
  await tabTo(page, add);
  await page.keyboard.press('Enter');
  await expect(page.getByText('Choose the result of the inspection.')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Passed' })).toBeFocused();
  await looksRight(page);

  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Failed' })).toBeChecked();
  await expect(page.getByLabel('Next inspection until')).toHaveCount(0);
  await looksRight(page);
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByLabel('Next inspection until')).toHaveValue('2028-03-09');
  await tabTo(page, page.getByLabel('Kilometres'));
  await page.keyboard.type('84650');
  await tabTo(page, page.getByText('More', { exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Station')).toBeVisible();
  await expectWholeNames(page);
  await looksRight(page);
  await tabTo(page, add);
  await page.keyboard.press('Enter');
  await expect(row(page, 'Inspection')).toContainText('Passed · 84,650 km');
});

test('a proposal that does not come is said, and the vignette is typed by hand', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await openCarWith(page);
  await page.route('**/paper-proposal?**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"code":"SYSTEM_UNAVAILABLE"}' }),
  );
  await page.getByRole('link', { name: 'Add a vignette' }).click();
  await page.getByRole('radio', { name: 'Week', exact: true }).check();
  await expect(page.getByRole('alert')).toContainText('could not be worked out');
  await looksRight(page);
  await page.getByLabel('First day').fill('2027-03-10');
  await page.getByLabel('Last day').fill('2027-03-16');
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(row(page, 'Vignette')).toContainText('16 March 2027');
});

test('a known vignette is not saved with the days of its old sort when the first proposal fails', async ({
  page,
  allowed,
}) => {
  allowed.push(REFUSED);
  await page.clock.setFixedTime(new Date('2027-03-10T12:00:00+02:00'));
  const month = { validFrom: '2027-03-10', validUntil: '2027-04-09', priceCents: 1990, vignette: { sort: 'MONTH' } };
  await openCarWith(page, { kind: 'VIGNETTE', ...month });
  let fails = true;
  await page.route('**/paper-proposal?**', (route) =>
    fails
      ? route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"code":"SYSTEM_UNAVAILABLE"}' })
      : route.continue(),
  );
  const compared = page.waitForResponse('**/paper-proposal?**');
  await row(page, 'Vignette').getByRole('link', { name: 'Vignette', exact: true }).click();
  await compared;
  await page.getByRole('radio', { name: 'Week', exact: true }).check();
  await expect(page.getByRole('alert')).toContainText('They are as they were saved: check them.');
  await expect(page.getByLabel('Last day')).toHaveValue('2027-04-09');
  await looksRight(page);

  fails = false;
  await page.getByRole('radio', { name: 'Month' }).check();
  await page.getByRole('radio', { name: 'Week', exact: true }).check();
  await expect(page.getByLabel('Last day')).toHaveValue('2027-03-16');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save the changes' }).click();
  await expect(row(page, 'Vignette')).toContainText('Week · €10.00');
});

test('while a proposal is slow the form says so and shows no older day; a reload asks again', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T12:00:00+02:00'));
  await openCarWith(page);
  await page.getByRole('link', { name: 'Add a vignette' }).click();
  await page.getByRole('radio', { name: 'Month' }).check();
  await expect(page.getByLabel('Last day')).toHaveValue('2027-04-09');
  let answers = false;
  await page.route('**/paper-proposal?**', (route) => (answers ? route.continue() : undefined));
  await page.getByRole('radio', { name: 'Week', exact: true }).check();
  await expect(page.getByText('Working out the days and the price')).toBeVisible();
  await expect(page.getByLabel('Last day')).toHaveValue('');
  await expect(page.getByLabel('Price in euro')).toHaveValue('');
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByRole('button', { name: 'Working it out' })).toBeDisabled();
  await looksRight(page);

  answers = true; // from now on: unroute() would let the first one go too, and the press that waits for it would save
  await page.reload();
  await expect(page.getByText('We kept what you typed. Check it and save.')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Week', exact: true })).toBeChecked();
  await expect(page.getByLabel('Last day')).toHaveValue('2027-03-16');
  await expect(page.getByLabel('Price in euro')).toHaveValue('10.00');
  await expectAboveTheMenu(page.getByRole('button', { name: 'Add the paper' }));
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(row(page, 'Vignette')).toContainText('16 March 2027');
  await expect(row(page, 'Vignette')).toContainText('Week · €10.00');
});

test('when the sign-in runs out at the proposal, it is asked for again', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await page.clock.setFixedTime(new Date('2027-03-10T12:00:00+02:00'));
  await openCarWith(page);
  await page.getByRole('link', { name: 'Add an inspection' }).click();
  await page.route('**/paper-proposal?**', (route) => route.fulfill(NOT_SIGNED_IN));
  await page.getByText('Passed', { exact: true }).click(); // check() would look at it again, and the form is gone by then
  await expect(page.getByText('You were signed out because the time was over.')).toBeVisible();
  await page.unroute('**/paper-proposal?**');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('radio', { name: 'Passed' })).toBeChecked();
  await expect(page.getByLabel('Next inspection until')).toHaveValue('2028-03-09');
  await expectAboveTheMenu(page.getByRole('button', { name: 'Add the paper' }));
});

test('with a kept draft the button is not behind the menu, in the longest forms in Bulgarian', async ({ page }) => {
  await openCarWith(page);
  const car = page.url();
  await chooseLanguage(page, 'Български');
  for (const [kind, choice] of [
    ['VIGNETTE', 'Ден'],
    ['INSPECTION', 'Нова кола, без преглед'],
    ['INSURANCE', '4 вноски'],
    ['TAX', 'На две вноски'],
  ]) {
    await page.goto(`${car}/papers/new?kind=${kind}`);
    await page.getByRole('radio', { name: choice, exact: true }).check();
    await page.reload();
    await expect(page.getByText('Запазихме въведеното.')).toBeVisible();
    await expect(page.getByRole('radio', { name: choice, exact: true })).toBeChecked();
    await expectAboveTheMenu(page.getByRole('button', { name: 'Добави документа' }));
    await page.getByText('Още', { exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Бележка (по желание)', exact: true })).toBeVisible();
    await looksRight(page);
  }
});

test('a vignette is there again after the sign-in ran out, and not in the form of an inspection', async ({
  page,
  allowed,
}) => {
  allowed.push(REFUSED);
  await openCarWith(page);
  await page.getByRole('link', { name: 'Add a vignette' }).click();
  await page.getByRole('radio', { name: 'Month' }).check();
  // An answer that arrives while the price is being typed would leave "19.905" in the field
  await expect(page.getByLabel('Price in euro')).toHaveValue('19.90');
  await page.getByLabel('Price in euro').fill('5');
  await page.route(PAPERS, (route) =>
    route.request().method() === 'POST' ? route.fulfill(NOT_SIGNED_IN) : route.continue(),
  );
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('We kept what you typed. Check it and save.')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Month' })).toBeChecked();
  await expect(page.getByLabel('Price in euro')).toHaveValue('5');
  await looksRight(page);
  await page.getByRole('link', { name: 'Back to the car' }).click();
  await page.getByRole('link', { name: 'Add an inspection' }).click();
  await expect(page.getByRole('radio', { name: 'Passed' })).not.toBeChecked();
  await expect(page.getByText('We kept what you typed.')).toHaveCount(0);
});

test('on the narrowest phone every sort stands on one line, in Bulgarian', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openCarWith(page);
  await page.getByRole('link', { name: 'Add a vignette' }).click();
  await chooseLanguage(page, 'Български');
  const heights = await page
    .getByRole('group', { name: 'Срок' })
    .locator('label')
    .evaluateAll((all) => all.map((label) => label.getBoundingClientRect().height));
  expect(new Set(heights)).toEqual(new Set([48]));
  await looksRight(page);
});

/** Also where a button has no room beside its day and stands below it. */
async function expectPartsApart(page: Page): Promise<void> {
  const parts = await page
    .locator('app-paper-parts .part')
    .evaluateAll((all) => all.map((part) => part.getBoundingClientRect()).map(({ top, bottom }) => ({ top, bottom })));
  expect(parts.length).toBeGreaterThan(1);
  parts.slice(1).forEach(({ top }, at) => expect(top - (parts[at]?.bottom ?? top)).toBeGreaterThanOrEqual(8));
}

test('somebody adds an insurance in four parts and ticks one, with the keyboard alone', async ({ page }) => {
  test.slow(); // looks at every state, light and dark
  await page.clock.setFixedTime(new Date('2027-04-01T12:00:00+03:00'));
  await openCarWith(page);
  await tabTo(page, page.getByRole('link', { name: 'Add an insurance' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const insurer = page.getByRole('combobox', { name: 'Insurer (optional)' });
  await tabTo(page, insurer);
  await page.keyboard.type('бул');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveText(['Бул Инс', 'Булстрад']);
  await looksRight(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(insurer).toHaveValue('Булстрад');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Number of the policy')).toBeFocused();
  await page.keyboard.type('EXAMPLE-0001');
  await tabTo(page, page.getByRole('radio', { name: '1 part' }));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: '4 parts' })).toBeChecked();
  await expect(page.getByText('It ends on 31 March 2028.')).toBeVisible();
  await expect(
    page.getByText('To pay until 1 April 2027, 1 July 2027, 1 October 2027 and 1 January 2028.'),
  ).toBeVisible();
  await expectAboveTheMenu(page.getByRole('button', { name: 'Add the paper' }));
  await looksRight(page);
  await openMore(page);
  await expect(page.getByLabel('Part 4, to pay until')).toHaveValue('2028-01-01');
  await expect(page.getByLabel('Part 1 is paid')).toBeChecked();
  await expect(page.getByLabel('Part 2 is paid')).not.toBeChecked();
  await expectWholeNames(page);
  await looksRight(page);
  await tabTo(page, page.getByRole('button', { name: 'Add the paper' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(page.getByText('The paper was added.')).toBeVisible();

  const insurance = row(page, 'Insurance');
  const paid = (day: string) => insurance.getByRole('button', { name: `Paid: the part until ${day}` });
  await expect(insurance.getByRole('button')).toHaveCount(3);
  await looksRight(page);
  const loads: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'GET' && request.url().includes('/garage/')) loads.push(new URL(request.url()).pathname);
  });
  await tabTo(page, paid('1 July 2027'), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const back = insurance.getByRole('button', { name: 'Take back: the part until 1 July 2027' });
  await expect(back).toBeFocused();
  // The number in the menu can be another one now; nothing of the page itself is loaded again
  await expect.poll(() => loads).toEqual(['/garage/v1/reminders']);
  await looksRight(page);
  expect(loads, 'also not later').toHaveLength(1);
  await expectPartsApart(page);
  await page.reload();
  await expect(insurance.getByRole('button')).toHaveCount(2);
  await expect(insurance).not.toContainText('1 July 2027');

  for (const day of ['1 October 2027', '1 January 2028']) await paid(day).click();
  await expect(insurance).toContainText('All parts are paid.');
  await looksRight(page);
});

test('a part whose day has passed says what can happen; a refused tick says why', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00+02:00'));
  const payments = ['2026-04-01', '2026-10-01'].map((dueOn, at) => ({ dueOn, paid: at === 0 }));
  await openCarWith(page, { ...INSURANCE, insurance: { payments } });
  const insurance = row(page, 'Insurance');
  await expect(insurance).toContainText('The insurer may end the insurance, from 15 days after that day');
  await looksRight(page);
  await page.route('**/payments/*', (route) => route.fulfill({ status: 409, json: { code: 'CAR_ARCHIVED' } }));
  await insurance.getByRole('button', { name: 'Paid: the part until 1 October 2026' }).click();
  await expect(insurance.getByRole('alert')).toContainText('This car is archived.');
  await expect(insurance).toContainText('To pay until 1 October 2026');
  await looksRight(page);
});

test('somebody adds a tax in two parts and then the next one, with the keyboard alone', async ({ page }) => {
  test.slow(); // looks at every state, light and dark
  await openCarWith(page);
  await tabTo(page, page.getByRole('link', { name: 'Add a tax' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  const year = page.getByLabel('Year', { exact: true });
  await tabTo(page, year);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('2095'); // the played service looks at the real calendar
  await expect(page.getByText('At once it costs 5 % less until 30 April 2095.')).toBeVisible();
  await expectAboveTheMenu(page.getByRole('button', { name: 'Add the paper' }));
  await expectWholeNames(page);
  await looksRight(page);
  await tabTo(page, page.getByRole('radio', { name: 'At once' }));
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('To pay until 30 June 2095 and 31 October 2095.')).toBeVisible();
  await openMore(page);
  await expect(page.getByLabel('Part 2, to pay until')).toHaveValue('2095-10-31');
  await looksRight(page);
  await tabTo(page, page.getByRole('button', { name: 'Add the paper' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(row(page, 'Tax')).toContainText('To pay until 30 June 2095');
  await expect(row(page, 'Tax')).toContainText('To pay until 31 October 2095');
  await looksRight(page);
  await tabTo(page, page.getByRole('link', { name: 'Add the next tax' }), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(year).toHaveValue('2096');
});

test('an address without a kind offers the four', async ({ page }) => {
  await openCarWith(page);
  await page.goto(`${page.url()}/papers/new`);
  await expect(page.getByRole('heading', { name: 'Add a paper' })).toBeVisible();
  await looksRight(page);
  await page.getByRole('link', { name: 'Add a tax' }).click();
  await expect(page.getByRole('heading', { name: 'Add a tax' })).toBeVisible();
  await expect(page.getByLabel('Year', { exact: true })).toBeVisible();
});
