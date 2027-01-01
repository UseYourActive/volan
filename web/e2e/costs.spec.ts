import { expect, type Page } from '@playwright/test';
import { chooseLanguage, cutOff, looksRight, signIn, tabTo, test } from './pages';

const COSTS = '**/garage/v1/cars/*/costs?**';
/** A browser reports every refused answer, and these tests ask for them. */
const REFUSED = /Failed to load resource/;
const NOW = '2026-12-31T12:00:00+02:00';
/** Steps that also reach what stands behind everything else. */
const PAST_THE_PAGE = 40;

interface Paid {
  spentOn: string;
  totalCents: number;
  kind?: string;
  odometerKm?: number;
}

/** 150 euros for 1,000 km in 2026, and 99 euros in 2025 without kilometres. */
const TWO_YEARS: Paid[] = [
  { kind: 'REPAIR', spentOn: '2026-03-02', totalCents: 10_000, odometerKm: 80_000 },
  { kind: 'PARKING', spentOn: '2026-07-09', totalCents: 5000, odometerKm: 81_000 },
  { kind: 'TYRES', spentOn: '2025-11-05', totalCents: 9900 },
];

/** A new car of Ben that cost this much, and the page of its costs is open. */
async function openCostsOf(page: Page, ...paid: Paid[]): Promise<void> {
  const name = `Car with costs ${crypto.randomUUID().slice(0, 8)}`;
  let token = '';
  page.on('request', (request) => {
    if (request.url().includes('/garage/')) token = request.headers()['authorization'] ?? token;
  });
  await page.clock.setFixedTime(new Date(NOW));
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByText('No fills noted yet')).toBeVisible();
  const carId = new URL(page.url()).pathname.split('/').at(-1);
  for (const one of paid) {
    const added = await page.request.post(`/garage/v1/cars/${carId}/expenses`, {
      data: { kind: 'OTHER', title: 'Made up', ...one },
      headers: { Authorization: token, 'Idempotency-Key': crypto.randomUUID() },
    });
    expect(added.status()).toBe(201);
  }
  await link(page, 'What the car costs').click();
  await expect(page.getByRole('heading', { name: 'What the car costs' })).toBeVisible();
  await expect(page.getByText(name)).toBeVisible();
}

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const chosen = (page: Page) =>
  page.getByRole('navigation', { name: 'Which time is shown' }).locator('[aria-current=page]');
const table = (page: Page, name: string) => page.getByRole('table', { name, exact: true });
/** Without the line of the heads. */
const rows = (page: Page, name: string) => table(page, name).locator('tbody').getByRole('row');
/** The large number; the tables can have the same amount. */
const sum = (page: Page, amount: string) => page.locator('p').filter({ hasText: amount }).and(text(page, amount));
const text = (page: Page, words: string) => page.getByText(words, { exact: true });

test('the costs of a year are read and another time is chosen, with the keyboard alone', async ({ page }) => {
  test.slow(); // looks at every state, light and dark
  await openCostsOf(page, ...TWO_YEARS);
  await expect(page).toHaveTitle('What the car costs – Volan');
  await expect(text(page, 'in the last 12 months')).toBeVisible();
  await expect(sum(page, '€150.00')).toBeVisible();
  await expect(text(page, '€0.15 for each kilometre')).toBeVisible();
  await expect(text(page, 'Over 1,000 km')).toBeVisible();
  await expect(rows(page, 'By kind')).toHaveText([/Repair\s*€100.00/, /Parking\s*€50.00/]);
  await expect(rows(page, 'By month')).toHaveCount(12);
  await expect(rows(page, 'By month').filter({ hasText: 'March 2026' })).toContainText('€100.00');
  await looksRight(page);

  await tabTo(page, link(page, 'Last year'), PAST_THE_PAGE);
  await page.keyboard.press('Enter');
  await expect(text(page, 'in 2025')).toBeVisible();
  await expect(link(page, 'Last year'), 'the choice keeps the focus').toBeFocused();
  await expect(sum(page, '€99.00')).toBeVisible();
  await expect(page.getByText('needs two different readings of the kilometres')).toBeVisible();
  await expect(page.getByText('for each kilometre', { exact: false })).toHaveCount(1);
  await expect(page.getByText(/€0\.00 for|Over 0/)).toHaveCount(0);
  await looksRight(page);

  await tabTo(page, link(page, 'Tyres'), PAST_THE_PAGE);
  expect(await cutOff(link(page, 'Tyres')), 'the ring of the focus is cut off').toEqual([]);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Expenses and service history' })).toBeVisible();
  expect(new URL(page.url()).search).toBe('?show=history');
});

test('the address keeps the time: after a reload, and with the back button', async ({ page }) => {
  await openCostsOf(page, ...TWO_YEARS);
  await expect(chosen(page)).toHaveText('Last 12 months');
  await link(page, 'Last year').click();
  await expect(sum(page, '€99.00')).toBeVisible();
  expect(new URL(page.url()).search).toBe('?time=last-year');
  await link(page, 'Everything').click();
  await expect(sum(page, '€249.00')).toBeVisible();
  await page.goBack();
  await expect(chosen(page)).toHaveText('Last year');
  await expect(sum(page, '€99.00')).toBeVisible();
  await page.goBack();
  await expect(chosen(page)).toHaveText('Last 12 months');
  await expect(sum(page, '€150.00')).toBeVisible();
  await page.goForward();
  await expect(sum(page, '€99.00')).toBeVisible();

  await page.reload();
  await expect(chosen(page)).toHaveText('Last year');
  await expect(sum(page, '€99.00')).toBeVisible();
  await expect(text(page, 'in 2025')).toBeVisible();
});

test('a slow answer for the time before does not replace the new one', async ({ page }) => {
  await openCostsOf(page, ...TWO_YEARS);
  await expect(sum(page, '€150.00')).toBeVisible();
  let arrives = (): void => undefined;
  const coming = new Promise<void>((done) => (arrives = done));
  const answered: string[] = [];
  await page.route(COSTS, async (route) => {
    if (route.request().url().includes('from=2026')) await coming;
    await route.continue().catch(() => undefined); // the page may have given it up
    answered.push(route.request().url());
  });
  await page.reload();
  await expect(page.getByText('Loading the costs')).toBeVisible();
  await looksRight(page);
  await link(page, 'Last year').click();
  await expect(sum(page, '€99.00')).toBeVisible();
  arrives();
  await expect.poll(() => answered.length).toBe(2);
  await expect(chosen(page)).toHaveText('Last year');
  await expect(sum(page, '€99.00')).toBeVisible();
  await expect(sum(page, '€150.00')).toHaveCount(0);
});

test('ten years of everything stay readable, and a screen reader gets every number of the bars', async ({ page }) => {
  test.slow(); // looks at two languages, light and dark
  // Each month of ten years but the fifth, with amounts up to the largest one of the service
  const months = Array.from({ length: 120 }, (_, i) => `${2017 + Math.floor(i / 12)}-${String((i % 12) + 1)}`)
    .map((month) => month.replace(/-(\d)$/, '-0$1'))
    .map((month, i) => ({ month, totalCents: i === 4 ? 0 : i === 60 ? 100_000_000 : 1000 + 137 * i }));
  const paid = months.filter(({ totalCents }) => totalCents);
  await openCostsOf(page, ...paid.map(({ month, totalCents }) => ({ spentOn: `${month}-01`, totalCents })));
  await link(page, 'Everything').click();
  await expect(text(page, 'in all')).toBeVisible();
  const euros = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' });
  await expect(rows(page, 'By month')).toHaveCount(120);
  expect(await rows(page, 'By month').locator('.number').allTextContents()).toEqual(
    months.map(({ totalCents }) => euros.format(totalCents / 100)).reverse(),
  );
  await expect(text(page, 'Most: €1,000,000.00 in January 2022')).toBeVisible();

  const drawing = page.locator('.drawing');
  await expect(drawing).toHaveAttribute('aria-hidden', 'true');
  const look = () =>
    drawing.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const inside = (part: Element) => {
        const { left, right } = part.getBoundingClientRect();
        // A bar is never thinner than can be seen, so the last one may end this much later
        return left >= box.left - 1 && right <= box.right + 2;
      };
      const years = [...element.querySelectorAll('.years span')];
      const edges = years.map((year) => year.getBoundingClientRect());
      const bars = [...element.querySelectorAll('.bar')];
      return {
        bars: bars.length,
        seen: bars.every((bar) => bar.getBoundingClientRect().width >= 1 && bar.getBoundingClientRect().height >= 1),
        inside: [...bars, ...years].every(inside),
        apart: edges.every((edge, i) => !i || edge.left > (edges[i - 1]?.right ?? 0)),
        years: years.map((year) => year.textContent),
      };
    });
  const right = { bars: 119, seen: true, inside: true, apart: true, years: ['2018', '2020', '2022', '2024', '2026'] };
  expect(await look()).toEqual(right);
  await looksRight(page);
  await chooseLanguage(page, 'Български');
  await expect(page.getByText('Най-много:')).toBeVisible();
  expect(await look()).toEqual(right);
  await looksRight(page);
});

test('nothing paid and a failure are never the same', async ({ page, allowed }) => {
  test.slow(); // looks at every state, light and dark
  allowed.push(REFUSED);
  await openCostsOf(page);
  await expect(page.getByText('Nothing was paid in this time.')).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await looksRight(page);
  let broken = true;
  await page.route(COSTS, (route) =>
    broken
      ? route.fulfill({
          status: 503,
          contentType: 'application/problem+json',
          body: '{"code":"SYSTEM_UNAVAILABLE"}',
        })
      : route.continue(),
  );
  await link(page, 'Everything').click();
  await expect(page.getByRole('alert')).toContainText('not available right now');
  await expect(page.getByText(/Nothing was paid/)).toHaveCount(0);
  await expect(chosen(page)).toHaveText('Everything');
  await looksRight(page);
  broken = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Nothing was paid yet.')).toBeVisible();
});

test('the costs of an archived car can still be read', async ({ page }) => {
  await openCostsOf(page, ...TWO_YEARS);
  await link(page, 'Back to the car').click();
  await page.getByRole('button', { name: 'Archive the car' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive the car' }).click();
  await expect(page.getByText('The car is archived.')).toBeVisible();
  await link(page, 'What the car costs').click();
  await expect(sum(page, '€150.00')).toBeVisible();
  await link(page, 'Last year').click();
  await expect(page.getByText('The cost for each kilometre is not known')).toBeVisible();
  await looksRight(page);
});
