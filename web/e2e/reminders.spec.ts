import { expect, type Page } from '@playwright/test';
import { answerWith, PAPERS } from './deadlines';
import { chooseLanguage, looksRight, signIn, tabTo, test } from './pages';
import { failToRemind, remindOf, REMINDERS, TWO } from './reminders';

const section = (page: Page) => page.getByRole('region', { name: /^(Reminders|Напомняния)$/ });
const items = (page: Page) => section(page).getByRole('listitem');
const entry = (page: Page) => page.getByRole('navigation').getByRole('link').first();
const inDays = (days: number) => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Sofia' }).format(new Date());
  return new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
};

/** A car of its own with one paper in the played service, so that no other test meets it. Afterwards the first page is open. */
async function carWith(page: Page, paper: (name: string) => object): Promise<string> {
  const name = `Car to remind of ${crypto.randomUUID().slice(0, 8)}`;
  const listed = page.waitForRequest('**/garage/v1/cars?**');
  await signIn(page, 'Ben', 'cars');
  const authorization = (await (await listed).headerValue('authorization')) ?? '';
  const send = async (path: string, data: object) => {
    const headers = { authorization, 'Idempotency-Key': crypto.randomUUID() };
    const answer = await page.request.post(`/garage/v1/cars${path}`, { headers, data });
    expect(answer.status()).toBe(201);
    return (await answer.json()) as { carId: string };
  };
  const { carId } = await send('', { name });
  await send(`/${carId}/papers`, paper(name));
  // The client has read its reminders before this car was there
  await page.goto('/app/');
  await expect(page.getByRole('heading', { name: 'Your cars' })).toBeVisible();
  await showAll(page);
  return name;
}

/** Ben has the cars of other tests too. */
async function showAll(page: Page): Promise<void> {
  const more = page.getByRole('button', { name: 'Show more reminders' });
  while (await more.isVisible()) await more.click();
}

const count = async (page: Page) => Number(/\d+/.exec(await entry(page).innerText())?.[0] ?? 0);

test('two open reminders above what ends next, and the number in the menu', async ({ page }) => {
  test.slow(); // looks at two languages, light and dark
  await answerWith(page, PAPERS.soon);
  await remindOf(page, TWO);
  await signIn(page, 'Sam', '');
  await expect(items(page)).toHaveText([
    /^\s*Insurance, Donau\w+\s*Payment due\s*Soon, in 10 days\s*10 January 2027\s*Paid\s*Seen\s*$/,
    /^\s*Vignette, Family car\s*Soon, in 12 days\s*12 January 2027\s*Renew the vignette\s*Seen\s*$/,
  ]);
  await expect(entry(page)).toHaveAccessibleName('What ends next 2 reminders');
  await expect(entry(page).getByText('2', { exact: true })).toBeInViewport({ ratio: 1 });
  const [last, title] = [
    await items(page).last().boundingBox(),
    await page.getByRole('heading', { level: 1 }).boundingBox(),
  ];
  expect((last?.y ?? NaN) + (last?.height ?? NaN)).toBeLessThan(title?.y ?? NaN);
  await looksRight(page);
  await chooseLanguage(page, 'Български');
  await expect(items(page).first()).toContainText(/Дължима вноска\s*Скоро, след 10 дни/);
  await expect(entry(page)).toHaveAccessibleName('Срокове 2 напомняния');
  await looksRight(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await looksRight(page);
});

test('the number in the menu covers neither the picture nor the name at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const many = Array.from({ length: 12 }, () => TWO.map((one) => ({ ...one, reminderId: crypto.randomUUID() })));
  await remindOf(page, many.flat());
  await signIn(page, 'Sam', '');
  await expect(entry(page).getByText('24', { exact: true })).toBeVisible();
  const overlaps = await entry(page).evaluate((link) => {
    const boxOf = (node: Node | null | undefined) => {
      const range = document.createRange();
      if (node) range.selectNodeContents(node);
      return range.getBoundingClientRect();
    };
    const number = boxOf(link.querySelector('[aria-hidden=true]:not(svg)'));
    const name = boxOf([...link.childNodes].find((node) => node instanceof Text && node.data.trim()));
    const picture = link.querySelector('path')?.getBoundingClientRect() ?? new DOMRect();
    const own = link.getBoundingClientRect();
    const meets = (a: DOMRect) =>
      a.left < number.right && number.left < a.right && a.top < number.bottom && number.top < a.bottom;
    return { name: meets(name), picture: meets(picture), leaves: number.right > own.right || number.top < own.top };
  });
  expect(overlaps).toEqual({ name: false, picture: false, leaves: false });
});

test('"Seen" with the keyboard alone: it goes without a reload, and is still gone after one', async ({ page }) => {
  const name = await carWith(page, () => ({
    kind: 'VIGNETTE',
    validFrom: inDays(-3),
    validUntil: inDays(3),
  }));
  const own = items(page).filter({ hasText: name });
  await expect(own).toContainText('Soon, in 3 days');
  const before = await count(page);
  expect(before).toBeGreaterThan(0);
  await page.evaluate(() => (document.documentElement.dataset['stayed'] = 'yes'));
  await own.getByRole('button', { name: /^Seen: Vignette/ }).focus();
  await page.keyboard.press('Enter');
  await expect(own).toHaveCount(0);
  const said = page.getByText(`Marked as seen: Vignette, ${name}`);
  await expect(said).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-stayed', 'yes');
  await looksRight(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your cars' })).toBeVisible();
  await showAll(page);
  await expect(page.getByText(`Vignette, ${name}`, { exact: true }).first(), 'it still ends').toBeVisible();
  await expect(own).toHaveCount(0);
});

test('"Paid" marks the part as paid and takes its reminder away', async ({ page }) => {
  const name = await carWith(page, () => ({
    kind: 'INSURANCE',
    validFrom: inDays(-100),
    validUntil: inDays(200),
    insurance: { payments: [{ dueOn: inDays(-20), paid: false }] },
  }));
  const own = items(page).filter({ hasText: name });
  await expect(own).toContainText(/Payment due\s*Overdue for 20 days/);
  const marked = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes('/payments/'));
  await own.getByRole('button', { name: /^Paid: Insurance/ }).focus();
  await page.keyboard.press('Enter');
  const answer = await marked;
  expect(answer.status()).toBe(200);
  expect(await answer.json()).toMatchObject({ insurance: { payments: [{ paid: true }] } });
  await expect(own).toHaveCount(0);
  await expect(page.getByText(`Marked as paid: Insurance, ${name}`)).toBeFocused();
});

test('"Renew" leads to the form of its kind, and a renewed paper is not reminded of any more', async ({ page }) => {
  const name = await carWith(page, () => ({
    kind: 'INSURANCE',
    validFrom: inDays(-360),
    validUntil: inDays(4),
  }));
  const own = items(page).filter({ hasText: name });
  const renew = own.getByRole('link', { name: `Renew the insurance: ${name}` });
  await renew.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Renew the insurance' })).toBeVisible();
  await page.getByText('1 part', { exact: true }).click();
  await expect(page.getByText(/^It ends on/)).toBeVisible();
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByText('The paper was added.')).toBeVisible();
  await entry(page).click();
  await expect(page.getByRole('heading', { name: 'Your cars' })).toBeVisible();
  await showAll(page);
  await expect(own.getByRole('link', { name: /^Renew/ })).toHaveCount(0);
});

test('a refusal leaves the reminder there and says why', async ({ page, allowed }) => {
  allowed.push(/Failed to load resource/);
  await answerWith(page, PAPERS.soon);
  await remindOf(page, TWO);
  await page.route(`${REMINDERS}/*/seen`, (route) =>
    route.fulfill({ status: 404, contentType: 'application/problem+json', body: '{"code":"REMINDER_NOT_FOUND"}' }),
  );
  await page.route('**/payments/*', (route) =>
    route.fulfill({ status: 409, contentType: 'application/problem+json', body: '{"code":"CAR_ARCHIVED"}' }),
  );
  await signIn(page, 'Sam', '');
  const seen = items(page).last().getByRole('button', { name: 'Seen' });
  // From the menu on, every control of both reminders is reached
  await tabTo(page, items(page).first().getByRole('button', { name: 'Paid' }));
  await page.keyboard.press('Enter');
  await expect(items(page).first().getByRole('alert')).toContainText('archived');
  await page.keyboard.press('Tab');
  await expect(items(page).first().getByRole('button', { name: 'Seen' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(items(page).last().getByRole('link', { name: 'Renew the vignette' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(seen).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(items(page).last().getByRole('alert')).toContainText('This reminder does not exist any more.');
  await expect(items(page)).toHaveCount(2);
  await expect(entry(page)).toHaveAccessibleName('What ends next 2 reminders');
  await looksRight(page);
});

test('without open reminders there is nothing in their place, and no number in the menu', async ({ page }) => {
  await answerWith(page, PAPERS.soon);
  await remindOf(page, []);
  await signIn(page, 'Sam', '');
  await expect(page.getByText('12 days until the vignette ends')).toBeVisible();
  await expect(section(page)).toHaveCount(0);
  await expect(page.getByText(/reminder/i)).toHaveCount(0);
  await expect(entry(page)).toHaveAccessibleName('What ends next');
  await looksRight(page);
});

test('reminders that cannot be read: the page says so, and what ends next is there', async ({ page, allowed }) => {
  allowed.push(/Failed to load resource/);
  await answerWith(page, PAPERS.soon);
  await failToRemind(page);
  await signIn(page, 'Sam', '');
  await expect(section(page)).toContainText('The reminders could not be read');
  await expect(page.getByText('12 days until the vignette ends')).toBeVisible();
  await expect(entry(page)).toHaveAccessibleName('What ends next');
  await looksRight(page);
  await remindOf(page, TWO);
  await tabTo(page, page.getByRole('button', { name: 'Try again' }));
  await page.keyboard.press('Enter');
  await expect(items(page)).toHaveCount(2);
  await expect(page.getByText('The reminders could not be read')).toHaveCount(0);
});
