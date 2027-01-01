import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, type Request, test as base } from '@playwright/test';

/** Pages that the design detector measures right now. Its own script tries a style that our policy refuses. */
export const measured = new WeakSet<Page>();
const REFUSED_STYLE = /^Applying inline style violates/;

/** Every test fails when the browser reports an error, also one that nobody sees on the page. */
export const test = base.extend<{ allowed: RegExp[] }>({
  allowed: [
    async ({ page }, use) => {
      const allowed: RegExp[] = [];
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (measured.has(page) && REFUSED_STYLE.test(message.text())) return;
        if (message.type() === 'error') errors.push(message.text());
      });
      await use(allowed);
      expect(errors.filter((e) => !allowed.some((a) => a.test(e)))).toEqual([]);
    },
    { auto: true },
  ],
});

/** The menu is there only for somebody who is signed in; on a phone signing out itself is behind a button. */
export async function expectSignedIn(page: Page): Promise<void> {
  await expect(page.getByRole('banner').getByRole('navigation')).toBeVisible();
}

export async function signIn(page: Page, person: string, to = 'cars'): Promise<void> {
  await page.goto(`/app/${to}`);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('link', { name: person }).click();
  await expectSignedIn(page);
}

/**
 * From the next sign-in on, this page has a person of its own, whose list of cars starts empty and gets no car of
 * another test. Call it before `signIn`; the page still shows the name of the person chosen there.
 * It works only with the played services: the changed token no longer fits its signature, which the played garage does
 * not check and a real service refuses. So no test marked @project or @people may use it.
 */
export async function asNewPerson(page: Page): Promise<void> {
  const sub = `new-${crypto.randomUUID()}`;
  await page.route('**/token', async (route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const tokens = (await response.json()) as { access_token: string };
    const [head, payload = '', signature] = tokens.access_token.split('.');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Record<string, unknown>;
    const changed = Buffer.from(JSON.stringify({ ...claims, sub })).toString('base64url');
    return route.fulfill({ response, json: { ...tokens, access_token: `${head}.${changed}.${signature}` } });
  });
}

/** The field with this name. The list that belongs to a field of make or model has the same name. */
export const fieldOf = (page: Page, name: string, exact = false): Locator =>
  page.getByLabel(name, { exact }).and(page.locator(':not([role=listbox])'));

const languages = (page: Page) => page.getByRole('combobox', { name: /^(Language|Език)$/ });

/** On a phone the language, the person and signing out are behind a button; elsewhere they are always there. */
export async function openAccount(page: Page): Promise<void> {
  const button = page.getByRole('button', { name: /^(Account|Профил)$/ });
  await expect(button.or(languages(page)).first()).toBeVisible();
  if (!(await languages(page).isVisible())) await button.click();
  await expect(languages(page)).toBeVisible();
}

/** Afterwards nothing covers the page. */
export async function chooseLanguage(page: Page, language: string): Promise<void> {
  await openAccount(page);
  await languages(page).selectOption(language);
  await page.keyboard.press('Escape');
}

export async function signOut(page: Page): Promise<void> {
  await openAccount(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
}

const renews = (request: Request) =>
  request.method() === 'POST' && !!request.postData()?.includes('grant_type=refresh_token');

/** Every request from now on that asks the sign-in for a new token. */
export function renewals(page: Page): Request[] {
  const asked: Request[] = [];
  page.on('request', (request) => {
    if (renews(request)) asked.push(request);
  });
  return asked;
}

/** The sign-in no longer knows the person. The browser reports the refused answer, so a test allows `Failed to load resource`. */
export async function refuseRenewals(page: Page): Promise<void> {
  await page.route('**/token', (route) =>
    renews(route.request())
      ? route.fulfill({
          status: 400,
          headers: { 'access-control-allow-origin': '*' },
          json: { error: 'invalid_grant' },
        })
      : route.fallback(),
  );
}

/**
 * No name of a field ends in dots because it is too long for the field. Asked again until it is so: Material makes the
 * gap for a new name only in the frame after it, and a name that is really too long stays cut off.
 */
export async function expectWholeNames(page: Page): Promise<void> {
  const names = page.locator('mat-form-field label');
  await expect(names.first()).toBeVisible();
  const cut = () =>
    names.evaluateAll((all) =>
      all.filter((name) => name.scrollWidth > name.clientWidth).map((name) => name.textContent),
    );
  await expect.poll(cut, { message: 'names that are cut off' }).toEqual([]);
}

/** Until the wanted thing has the focus, as somebody without a mouse does it. */
export async function tabTo(page: Page, wanted: Locator, steps = 15): Promise<void> {
  for (let i = 0; i < steps && !(await wanted.evaluate((e) => e === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(wanted).toBeFocused();
}

/** What the ring needs around a control: its width and its distance. */
export const ROOM = 5;

/** The sides on which something that cuts off its content leaves less room than the ring needs. */
export const cutOff = (element: Locator) =>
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

/** Waits until nothing fades or moves any more: in the middle of a fade every colour is a wrong one. */
export async function standsStill(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const running = () =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity);
    // A dialog starts its fade one frame after it is there, so an empty list counts only after two frames
    do {
      await Promise.allSettled(running().map((a) => a.finished));
      await frame();
      await frame();
    } while (running().length > 0);
  });
}

/** What breaks the look of docs/design/README.md on the page as it is shown now: the place of the accent, and the letters. */
const againstTheLook = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const LEAST = 14;
    const LARGE = 24;
    const asColour = (value: string) => {
      const probe = document.createElement('i');
      probe.style.color = value;
      document.body.append(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    };
    const accent = asColour('var(--mat-sys-primary)');
    /** The size as it is drawn: the name of a field is made smaller by a transform. */
    const scaleOf = (element: Element | null): number =>
      element ? new DOMMatrix(getComputedStyle(element).transform).a * scaleOf(element.parentElement) : 1;
    const found: string[] = [];
    for (const element of document.body.querySelectorAll<HTMLElement>('*')) {
      const { width, height } = element.getBoundingClientRect();
      if (width <= 1 || height <= 1 || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        continue;
      const say = (what: string) => found.push(`${what}: ${element.outerHTML.slice(0, 120)}`);
      const style = getComputedStyle(element);
      const hasText =
        element.matches('input:not([type=checkbox]), select, textarea') ||
        [...element.childNodes].some((node) => node instanceof Text && node.data.trim());
      if (hasText) {
        const size = parseFloat(style.fontSize) * scaleOf(element);
        if (size < LEAST - 0.01) say(`text of ${size} px`);
        if (style.color === accent && size < LARGE) say(`text of ${size} px in the accent`);
        if (!style.fontFamily.startsWith('"Sofia Sans')) say(`text in ${style.fontFamily}`);
      }
      if (/hidden|clip/.test(style.overflowX) && element.innerText && element.scrollWidth > element.clientWidth + 1)
        say('text cut off');
      for (const pseudo of [null, '::before', '::after']) {
        const part = getComputedStyle(element, pseudo);
        if (pseudo && part.content === 'none') continue;
        if (part.backgroundColor === accent && !element.matches('.mat-mdc-unelevated-button'))
          say('filled with the accent');
        const lines = (['Top', 'Right', 'Bottom', 'Left'] as const).filter(
          (side) => parseFloat(part[`border${side}Width`]) > 0 && part[`border${side}Color`] === accent,
        );
        // D2.4: what has ended, and on the page of what ends next also what ends soon
        if (lines.length && !element.matches('.ended, .urgent')) say('a line in the accent');
        if (part.outlineStyle !== 'none' && part.outlineColor === accent) say('the focus in the accent');
      }
    }
    return found;
  });

/** Also for the pictures, which show every page. */
export async function expectTheLook(page: Page): Promise<void> {
  await standsStill(page);
  expect(await againstTheLook(page), 'the look of docs/design/README.md').toEqual([]);
}

/** What must be true of every page, in every state. */
export async function looksRight(page: Page): Promise<void> {
  const wider = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wider, 'the page can be moved sideways').toBeLessThanOrEqual(0);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await expectTheLook(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map((v) => `${colorScheme}: ${v.id} ${v.nodes.map((n) => n.html).join(' ')}`),
      'accessibility',
    ).toEqual([]);
  }
}
