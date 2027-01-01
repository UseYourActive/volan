import { expect, type Locator, type Page } from '@playwright/test';
import { answerWith, DEADLINES, PAPERS } from './deadlines';
import { chooseLanguage, looksRight, signIn, tabTo, test } from './pages';

const LONGEST = 'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkwagens';
const FAR = 'Nothing ends within 30 days.';
const table = (page: Page, head: string) =>
  page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: head, exact: true }) });
/** The lines of the table, without its head. */
const rows = (page: Page, head: string) =>
  table(page, head)
    .getByRole('row')
    .filter({ has: page.getByRole('cell') });

test('something ended: two cars with four papers, the soonest first, with the keyboard alone', async ({ page }) => {
  test.slow(); // looks at two languages, light and dark
  await answerWith(page, PAPERS.ended);
  await signIn(page, 'Sam', '');
  await expect(page).toHaveTitle('What ends next – Volan');
  await expect(rows(page, 'Paper')).toHaveText([
    /Inspection, Family car\s*Ended 3 days ago\s*28 December 2026/,
    /Vignette, Family car\s*Soon, in 12 days\s*12 January 2027/,
    new RegExp(`Insurance, ${LONGEST}\\s*In 90 days\\s*31 March 2027`),
    new RegExp(`Tax, ${LONGEST}\\s*In 181 days\\s*30 June 2027`),
  ]);
  await expect(rows(page, 'Name')).toHaveText([
    /Family car\s*Not added yet: Insurance, Tax/,
    new RegExp(`${LONGEST}\\s*Not added yet: Inspection, Vignette`),
  ]);
  await expect(page.getByText('3 days since the inspection ended')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(FAR)).toBeHidden();
  await looksRight(page);

  // The menu, then each paper and each car: every link is reached, in the order it is read
  await tabTo(page, page.getByRole('main').getByRole('link').first());
  for (const link of (await page.getByRole('main').getByRole('link').all()).slice(1)) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
  }
  await chooseLanguage(page, 'Български');
  await expect(page.getByRole('heading', { name: 'Какво изтича първо' })).toBeVisible();
  await expect(page.getByText('3 дни откакто изтече техническият преглед')).toBeVisible();
  // The longest day stays in one line, and a long name begins on the line of the words beside it
  expect((await page.getByText('28 декември 2026 г.', { exact: true }).boundingBox())?.height).toBe(24);
  const top = async (text: Locator) =>
    text.evaluate((e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      return range.getClientRects()[0]?.top;
    });
  const long = rows(page, 'Документ').last();
  expect(await top(long.getByRole('link'))).toBe(await top(long.getByText('След 181 дни')));
  await looksRight(page);
});

test('something soon: it stands out by a word', async ({ page }) => {
  await answerWith(page, PAPERS.soon);
  await signIn(page, 'Sam', '');
  await expect(page.getByText('12 days until the vignette ends')).toBeInViewport({ ratio: 1 });
  await expect(rows(page, 'Paper').first()).toContainText('Soon, in 12 days');
  await expect(page.getByText(FAR)).toBeHidden();
  await looksRight(page);
});

test('parts that are not paid: "payment due" in both languages, also beside the end of the same paper', async ({
  page,
}) => {
  test.slow(); // looks at two languages, light and dark
  await answerWith(page, PAPERS.parts);
  await signIn(page, 'Sam', '');
  await expect(rows(page, 'Paper')).toHaveText([
    /Tax, Family car\s*Payment due\s*Overdue for 61 days\s*31 October 2026/,
    new RegExp(`Insurance, ${LONGEST}\\s*Payment due\\s*Soon, in 10 days\\s*10 January 2027`),
    new RegExp(`Insurance, ${LONGEST}\\s*In 90 days\\s*31 March 2027`),
  ]);
  await expect(page.getByText('61 days since a payment for the tax was due')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('2 papers')).toBeVisible();
  await looksRight(page);
  await chooseLanguage(page, 'Български');
  await expect(rows(page, 'Документ').nth(1)).toContainText(/Дължима вноска\s*Скоро, след 10 дни/);
  await looksRight(page);
});

test('nothing soon: says so, and what ends then', async ({ page }) => {
  await answerWith(page, PAPERS.later);
  await signIn(page, 'Sam', '');
  await expect(page.getByText(FAR)).toBeVisible();
  await expect(page.getByText('90 days until the insurance ends')).toBeInViewport({ ratio: 1 });
  await expect(rows(page, 'Paper')).toHaveCount(2);
  await looksRight(page);
});

test('cars without papers: says so', async ({ page }) => {
  await answerWith(page, PAPERS.none);
  await signIn(page, 'Sam', '');
  await expect(page.getByText('There are no papers yet. Open a car')).toBeVisible();
  await expect(rows(page, 'Name')).toHaveCount(2);
  await looksRight(page);
});

// Sam has no cars in the played service
test('somebody without cars reads what to do first, and does it with the keyboard alone', async ({ page }) => {
  await signIn(page, 'Sam', '');
  await expect(page.getByText('There is no car in your list. Add one and then its papers')).toBeVisible();
  const add = page.getByRole('link', { name: 'Add a car' });
  await expect(add).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('table')).toHaveCount(0);
  await looksRight(page);
  await tabTo(page, add);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();
});

test('while the answer is coming and after a failure, never that there is nothing', async ({ page, allowed }) => {
  allowed.push(/Failed to load resource/);
  let letGo = () => undefined as void;
  const held = new Promise<void>((done) => (letGo = done));
  await page.route(DEADLINES, async (route) => {
    await held;
    await route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: '{"code":"SYSTEM_UNAVAILABLE"}',
    });
  });
  await signIn(page, 'Sam', '');
  await expect(page.getByText('Loading what ends next')).toBeVisible();
  await expect(page.getByText('There is no car')).toBeHidden();
  await looksRight(page);
  letGo();
  await expect(page.getByRole('alert')).toContainText('not available right now');
  await expect(page.getByText('There is no car')).toBeHidden();
  await looksRight(page);
  await answerWith(page, PAPERS.soon);
  await tabTo(page, page.getByRole('button', { name: 'Try again' }));
  await page.keyboard.press('Enter');
  await expect(rows(page, 'Paper')).toHaveCount(3);
});

test('many cars: more of each table on request, and "back" from a car leads here again', async ({ page }) => {
  await signIn(page, 'Anna', '');
  await expect(page.getByText('3 days since the inspection ended')).toBeVisible();
  await expect(rows(page, 'Paper')).toHaveCount(20);
  await expect(rows(page, 'Name')).toHaveCount(20);
  const more = page.getByRole('button', { name: 'Show more', exact: true });
  await more.last().click();
  await expect(rows(page, 'Name')).toHaveCount(40);
  await expect(page.getByText('40 cars')).toBeVisible();
  await more.first().click();
  await expect(rows(page, 'Paper')).toHaveCount(22);
  await expect(page.getByText('22 papers')).toBeVisible();
  await looksRight(page);

  await rows(page, 'Paper').first().getByRole('link').click();
  await expect(page.getByRole('link', { name: 'Renew the inspection', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'What ends next' })).toBeVisible();
});

test('a paper that was just added is there', async ({ page }) => {
  const name = `Car that ends ${crypto.randomUUID().slice(0, 8)}`;
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Add a vignette' }).click();
  await page.getByRole('radio', { name: 'Week', exact: true }).check();
  // So long ago that it stands above the papers of other tests
  await page.getByLabel('First day').fill('2001-01-01');
  await page.getByLabel('Last day').fill('2001-01-07');
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByText('The paper was added.')).toBeVisible();
  await page.getByRole('link', { name: 'What ends next' }).click();
  const row = rows(page, 'Paper').filter({ hasText: name });
  await expect(row).toContainText(/Ended \d+ days ago/);
  await expect(row).toContainText('7 January 2001');
  await expect(rows(page, 'Name').filter({ hasText: name })).toContainText('Not added yet: Insurance, Inspection, Tax');
});
