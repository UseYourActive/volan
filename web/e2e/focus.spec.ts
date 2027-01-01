import { expect, type Locator, type Page } from '@playwright/test';
import { looksRight, openAccount, signIn, standsStill, tabTo, test } from './pages';

/** Steps that also reach what stands behind a whole list. */
const PAST_THE_LIST = 40;
/** What the ring needs around a button: its width and its distance. */
const ROOM = 5;

/** What is drawn around an element, and how much of it can be seen through it and everything it stands in. */
const ringOf = (element: Locator) =>
  element.evaluate((e) => {
    const probe = document.createElement('i');
    probe.style.color = 'var(--mat-sys-on-surface)';
    document.body.append(probe);
    const text = getComputedStyle(probe).color;
    probe.remove();
    let opacity = 1;
    for (let one: Element | null = e; one; one = one.parentElement) opacity *= Number(getComputedStyle(one).opacity);
    const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(e);
    return { outlineStyle, outlineWidth, colourOfText: outlineColor === text, opacity };
  });
const RING = { outlineStyle: 'solid', outlineWidth: '3px', colourOfText: true, opacity: 1 };

/** The sides on which something that cuts off its content leaves less room than the ring needs. */
const cutOff = (element: Locator) =>
  element.evaluate((e, room) => {
    const own = e.getBoundingClientRect();
    const found: string[] = [];
    for (let one = e.parentElement; one && one !== document.body; one = one.parentElement) {
      const { overflowX, overflowY, clipPath } = getComputedStyle(one);
      if (overflowX === 'visible' && overflowY === 'visible' && clipPath === 'none') continue;
      const box = one.getBoundingClientRect();
      const left = box.left + one.clientLeft;
      const top = box.top + one.clientTop;
      const free = {
        left: own.left - left,
        top: own.top - top,
        right: left + one.clientWidth - own.right,
        bottom: top + one.clientHeight - own.bottom,
      };
      for (const [side, px] of Object.entries(free))
        if (px < room) found.push(`${side} of ${one.tagName} ${one.className}: ${px} px`);
    }
    return found;
  }, ROOM);

/** Goes there with Tab, and looks at the ring in light and in dark. Afterwards it has the focus. */
async function showsTheRing(page: Page, control: Locator, ringed = control): Promise<void> {
  await standsStill(page);
  await expect(control).not.toBeFocused();
  expect((await ringOf(ringed)).outlineStyle, 'no ring without the focus').toBe('none');
  // In the page and not in the window, which follows the focus
  const place = () =>
    ringed.evaluate((e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      return [x + scrollX, y + scrollY, width, height].map((px) => Math.round(px * 100) / 100);
    });
  await tabTo(page, control, PAST_THE_LIST);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await standsStill(page);
    expect(await ringOf(ringed), colorScheme).toEqual(RING);
  }
  expect(await cutOff(ringed), 'the ring is cut off').toEqual([]);
  // Compared only now: on the way here empty fields say what is missing, and that moves what stands below them
  const withRing = await place();
  await control.evaluate((e) => e.blur());
  expect((await ringOf(ringed)).outlineStyle, 'no ring after the focus').toBe('none');
  expect(await place(), 'the ring moves nothing').toEqual(withRing);
  await control.focus();
  expect(await ringOf(ringed), 'the ring is there again').toEqual(RING);
}

test('each kind of button shows the focus of the keyboard with the ring', async ({ page }) => {
  test.slow(); // looks at several states, light and dark
  await page.goto('/app/cars');
  await showsTheRing(page, page.getByRole('button', { name: 'Sign in' }));
  await looksRight(page);
  await signIn(page, 'Anna');
  await showsTheRing(page, page.getByRole('link', { name: 'Add a car' }));

  await page.getByRole('link', { name: 'Family car', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Family car' })).toBeVisible();
  await expect(page.getByRole('definition')).toHaveCount(5);
  await showsTheRing(page, page.getByRole('link', { name: 'Change the car' }));
  const archive = page.getByRole('button', { name: 'Archive the car' });
  await showsTheRing(page, archive);
  await looksRight(page);

  // The question before it is archived; the answer is no
  await page.keyboard.press('Enter');
  const question = page.getByRole('dialog');
  const no = question.getByRole('button', { name: 'Keep it in the list' });
  const yes = question.getByRole('button', { name: 'Archive the car' });
  await expect(no).toBeVisible();
  // One of them has the focus from the beginning, so each is looked at after the other one had it
  await tabTo(page, yes);
  await showsTheRing(page, no);
  await showsTheRing(page, yes);
  await looksRight(page);
  await tabTo(page, no);
  await page.keyboard.press('Enter');
  await expect(question).toBeHidden();
});

test('"Sign out" shows the whole ring, also in the panel of a phone', async ({ page }) => {
  await signIn(page, 'Sam');
  await expect(page.getByText('There is no car in your list.')).toBeVisible();
  await openAccount(page);
  await showsTheRing(page, page.getByRole('button', { name: 'Sign out' }));
  await looksRight(page);
});

test('a checkbox shows the focus of the keyboard with a ring that can be seen', async ({ page }) => {
  await signIn(page, 'Anna');
  await page
    .getByRole('link', { name: /^Old van/ })
    .first()
    .click();
  await page.getByRole('link', { name: 'Fuel and consumption' }).click();
  await page.getByRole('link', { name: 'Note a fill' }).click();
  const full = page.getByRole('checkbox', { name: 'Filled up completely' });
  await expect(full).toBeVisible();
  await expect(page.getByText(/^Last noted:/)).toBeVisible();
  // The checkbox itself is invisible; the ring is around the box that is drawn in its place
  const box = page.locator('.mdc-checkbox').filter({ has: full }).locator('.mdc-checkbox__background');
  await showsTheRing(page, full, box);
  const words = await page.getByText('Filled up completely').evaluate((label) => {
    const range = document.createRange();
    range.selectNodeContents(label);
    return range.getBoundingClientRect().left;
  });
  const drawn = (await box.boundingBox()) ?? { x: NaN, width: NaN };
  expect(words - drawn.x - drawn.width, 'the ring touches the words').toBeGreaterThan(ROOM);
  await looksRight(page);
});

test('a click with the mouse leaves no ring', async ({ page }) => {
  await signIn(page, 'Anna');
  await expect(page.getByText('20 cars')).toBeVisible();
  const more = page.getByRole('button', { name: 'Show more' });
  await more.click();
  await expect(page.getByText('40 cars')).toBeVisible();
  await expect(more).toBeFocused();
  expect((await ringOf(more)).outlineStyle).toBe('none');
});
