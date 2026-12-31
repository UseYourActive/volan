import { expect, type Page } from '@playwright/test';
import { chooseLanguage, looksRight, openAccount, signIn, tabTo, test } from './pages';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 840;
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const entry = (page: Page) => menu(page).getByRole('link', { name: 'Your cars' });

test('the menu is at the left of a wide window and at the bottom of a phone', async ({ page }) => {
  await signIn(page, 'Anna');
  await expect(page.getByText('20 cars')).toBeVisible();
  const size = page.viewportSize() ?? { width: 0, height: 0 };
  const place = async () => (await entry(page).boundingBox()) ?? { x: NaN, y: NaN, width: NaN, height: NaN };
  const content = (await page.getByRole('main').boundingBox()) ?? { x: NaN };
  const before = await place();
  if (isPhone(page)) {
    expect(before.y).toBeGreaterThan(size.height - 60);
    expect(before.y + before.height).toBeLessThanOrEqual(size.height);
    expect(content.x).toBe(0);
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeHidden();
  } else {
    expect(before.x + before.width).toBeLessThanOrEqual(content.x);
    await expect(page.getByRole('button', { name: 'Account' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeInViewport({ ratio: 1 });
  }
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  expect(await place(), 'it stays when the page scrolls').toEqual(before);
  await looksRight(page);
});

test('no page moves sideways at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/app/signed-in?error=access_denied');
  await expect(page.getByText('This account is not invited.')).toBeVisible();
  await looksRight(page);
  await chooseLanguage(page, 'Български');
  await expect(page.getByText('Този профил не е поканен.')).toBeVisible();
  await looksRight(page);
  await chooseLanguage(page, 'English');
  await signIn(page, 'Sam');
  await expect(page.getByText('There is no car in your list.')).toBeVisible();
  await looksRight(page);
  await chooseLanguage(page, 'Български');
  await openAccount(page);
  await looksRight(page);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Добави кола' }).click();
  await expect(page.getByLabel('Име')).toBeVisible();
  await looksRight(page);
});

test('every name in the bar stands on one line inside its entry at 320 px, in both languages', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signIn(page, 'Sam');
  /** The names that need more than one line, or are wider or higher than the entry they stand in. */
  const tooLong = () =>
    page.locator('app-menu .entry').evaluateAll((entries) =>
      entries.flatMap((entry) => {
        const words = [...entry.childNodes].find((node) => node instanceof Text && node.data.trim());
        if (!words) return ['an entry without a name'];
        const range = document.createRange();
        range.selectNodeContents(words);
        const lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)));
        const [name, box] = [range.getBoundingClientRect(), entry.getBoundingClientRect()];
        const inside =
          name.left >= box.left && name.right <= box.right && name.top >= box.top && name.bottom <= box.bottom;
        return lines.size === 1 && inside && box.bottom <= innerHeight ? [] : [entry.textContent.trim()];
      }),
    );
  for (const [language, account] of [
    ['English', 'Account'],
    ['Български', 'Профил'],
  ] as const) {
    await chooseLanguage(page, language);
    await expect(page.getByRole('button', { name: account })).toBeVisible();
    expect(await tooLong(), `names that do not fit in ${language}`).toEqual([]);
  }
});

test('the language, the person and signing out are reached with the keyboard alone', async ({ page }) => {
  await signIn(page, 'Anna');
  await expect(page.getByText('20 cars')).toBeVisible();
  const language = page.getByRole('combobox', { name: 'Language' });
  const leave = page.getByRole('button', { name: 'Sign out' });
  if (isPhone(page)) {
    const account = page.getByRole('button', { name: 'Account' });
    await tabTo(page, account);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('group', { name: 'Account' })).toContainText('Anna');
    await looksRight(page);
    await page.keyboard.press('Tab');
    await expect(language).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(language).toBeHidden();
    await expect(account).toBeFocused();
    await page.keyboard.press('Enter');
    // Whoever touches the page beside it closes it too
    await page.getByRole('heading', { name: 'Your cars' }).click();
    await expect(leave).toBeHidden();
    await tabTo(page, account, 40); // from there past the whole list
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('group', { name: 'Account' })).toContainText('Anna');
  await tabTo(page, language);
  await page.keyboard.press('Tab');
  await expect(leave).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('whoever turns the phone while "Account" is open finds the whole menu at the left', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, 'Anna');
  await openAccount(page);
  const language = page.getByRole('combobox', { name: 'Language' });
  await language.focus();
  await page.setViewportSize({ width: 844, height: 390 });
  const account = page.getByRole('group', { name: 'Account' });
  await expect(account.and(page.locator(':popover-open'))).toHaveCount(0);
  await expect(language, 'the keyboard goes on where it was').toBeFocused();
  // A trial presses nothing, but fails when something lies above it
  await page.getByRole('link', { name: 'Volan', exact: true }).click({ trial: true });
  await entry(page).click({ trial: true });
  const [pages, person] = [await entry(page).boundingBox(), await account.boundingBox()];
  expect(person?.y).toBeGreaterThanOrEqual((pages?.y ?? NaN) + (pages?.height ?? NaN));
  await page.getByRole('button', { name: 'Sign out' }).click({ trial: true });
  await looksRight(page);

  // And back: it is closed, and opens again
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(language).toBeHidden();
  await openAccount(page);
});

test('the chosen entry has a line and not only another colour', async ({ page }) => {
  await signIn(page, 'Anna', 'nothing-here');
  await expect(page.getByRole('heading', { name: 'There is no such page' })).toBeVisible();
  /** The colours of the lines, and whether each can be seen at all. */
  const lines = () =>
    entry(page).evaluate((e) => {
      const style = getComputedStyle(e);
      return (['Top', 'Left'] as const).filter(
        (side) => parseFloat(style[`border${side}Width`]) >= 3 && style[`border${side}Color`] !== 'rgba(0, 0, 0, 0)',
      );
    });
  expect(await lines()).toEqual([]);
  await expect(entry(page)).not.toHaveAttribute('aria-current');
  await entry(page).click();
  await expect(page.getByText('20 cars')).toBeVisible();
  await expect(entry(page)).toHaveAttribute('aria-current', 'page');
  expect(await lines()).toEqual([isPhone(page) ? 'Top' : 'Left']);
});

test('a long list is read to its end, and the menu covers nothing that has the focus', async ({ page }) => {
  const browser = await page.context().newCDPSession(page);
  await browser.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34 } });
  await signIn(page, 'Anna');
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('40 cars')).toBeVisible();
  const last = page.getByRole('link', { name: 'Archived cars' });
  /** Whether a finger in the middle and at the lower edge of what has the focus reaches it. */
  const covered = () =>
    page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return [];
      const { x, y, width, height } = e.getBoundingClientRect();
      return [y + height / 2, y + height - 2]
        .filter((at) => !e.contains(document.elementFromPoint(x + width / 2, at)))
        .map((at) => `${e.textContent.trim()} at ${at}`);
    });
  await page.getByRole('main').focus();
  for (let i = 0; i < 60 && !(await last.evaluate((e) => e === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
    expect(await covered()).toEqual([]);
  }
  await expect(last).toBeFocused();

  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const end = (await last.boundingBox()) ?? { y: NaN, height: NaN };
  const free = isPhone(page) ? (await entry(page).boundingBox())?.y : (page.viewportSize()?.height ?? 0) - 34;
  expect(end.y + end.height).toBeLessThanOrEqual(free ?? NaN);
});
