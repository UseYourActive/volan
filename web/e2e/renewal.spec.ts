import { expect, type Page } from '@playwright/test';
import { looksRight, refuseRenewals, renewals, signIn, test } from './pages';

const TIME_OVER = 'You were signed out because the time was over.';
const SLEPT = '02:00:00';
/** The browser reports a refused answer, and one test asks for it. */
const REFUSED = /Failed to load resource/;

interface Tokens {
  access_token: string;
  id_token: string;
  refresh_token: string;
  expires_in: number;
}

/** What the sign-in answers to the next request of this kind. */
async function nextTokens(page: Page, kind: 'authorization_code' | 'refresh_token'): Promise<Tokens> {
  const answer = await page.waitForResponse(
    (response) => !!response.request().postData()?.includes(`grant_type=${kind}`) && response.ok(),
  );
  return (await answer.json()) as Tokens;
}

/** Notices the sentence also when it is there only for a moment. The answer says whether it ever was. */
async function watchFor(page: Page, sentence: string): Promise<() => Promise<boolean>> {
  await page.evaluate((text) => {
    const look = () => {
      if (document.body.innerText.includes(text)) document.documentElement.dataset['seen'] = 'yes';
    };
    look();
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true, characterData: true });
  }, sentence);
  return () => page.evaluate(() => document.documentElement.dataset['seen'] === 'yes');
}

/** Jumps, and waits until the page has taken the new token: then it notes again that somebody is signed in. */
async function jumpAndRenew(page: Page, jump: number | string): Promise<Tokens> {
  await page.evaluate(() => sessionStorage.removeItem('was-signed-in'));
  const next = nextTokens(page, 'refresh_token');
  await page.clock.fastForward(jump);
  const renewed = await next;
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('was-signed-in'))).toBe('yes');
  return renewed;
}

/** The time in the page, whose clock the test moves. */
const now = (page: Page) => page.evaluate(() => Date.now());

/** When the token ends, in milliseconds, as the token itself says it. */
function endOf(token: string): number {
  const claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as { exp: number };
  return claims.exp * 1000;
}

const newName = (project: string) => `Lasting car ${project} ${crypto.randomUUID().slice(0, 8)}`;

/** Ben has a car, and the form that changes it is open. */
async function openChange(page: Page, name: string): Promise<void> {
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Change the car' }).click();
  await expect(page.getByLabel('Name')).toHaveValue(name);
}

/** With @people it runs against Keycloak too, whose token lasts 10 minutes: the sign-in itself says how far to jump. */
test('the token is renewed before it ends, and an open form notices nothing @people', async ({ page }, info) => {
  const name = newName(info.project.name);
  await page.clock.install();
  const first = nextTokens(page, 'authorization_code');
  await signIn(page, 'Ben', 'cars/new');
  const old = await first;
  await page.getByLabel('Name').fill(name);
  const asked = renewals(page);
  const wasOver = await watchFor(page, TIME_OVER);

  const renewed = await jumpAndRenew(page, (old.expires_in - 30) * 1000);
  expect(renewed.access_token).not.toBe(old.access_token);
  await page.clock.fastForward(90_000); // a minute after the end of the first token
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await expect(page.getByLabel('Name')).toHaveValue(name);

  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
  expect(kept, 'the draft is still there').toContain(name);
  for (const token of [renewed.access_token, renewed.id_token, renewed.refresh_token]) {
    expect(token).toBeTruthy();
    expect(kept).not.toContain(token);
  }

  const call = page.waitForRequest((request) => request.method() === 'POST' && request.url().includes('/garage/'));
  await page.getByRole('button', { name: 'Add the car' }).click();
  expect((await call).headers()['authorization']).toBe(`Bearer ${renewed.access_token}`);
  await expect(page.getByText(`The car "${name}" was added.`)).toBeVisible();
  expect(asked).toHaveLength(1);
  expect(await wasOver()).toBe(false);
});

test('after a sleep of two hours the form that changes a car is still there', async ({ page }, info) => {
  const name = newName(info.project.name);
  await page.clock.install();
  await signIn(page, 'Ben', 'cars/new');
  await openChange(page, name);
  await page.getByLabel('Make').fill('Toyota');
  const asked = renewals(page);
  const wasOver = await watchFor(page, TIME_OVER);

  await page.clock.fastForward(SLEPT);
  // Pressed at once, perhaps before the new token is there
  await page.getByRole('button', { name: 'Save the changes' }).click();
  await expect(page.getByText('The changes are saved.')).toBeVisible();
  await page.getByRole('link', { name: 'Change the car' }).click();
  await page.getByLabel('Model').fill('Corolla');

  await jumpAndRenew(page, SLEPT);
  expect(asked).toHaveLength(2);
  await page.clock.fastForward(20_000); // longer than anybody waits for the renewal
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await expect(page.getByLabel('Make')).toHaveValue('Toyota');
  await expect(page.getByLabel('Model')).toHaveValue('Corolla');
  expect(await wasOver()).toBe(false);
});

test('a refused renewal is said once the token has ended, not before', async ({ page, allowed }) => {
  allowed.push(REFUSED);
  await page.clock.install();
  await signIn(page, 'Ben', 'cars/new');
  await refuseRenewals(page);
  const refused = page.waitForResponse((response) => response.status() === 400);
  await page.clock.fastForward('59:30');
  await refused;
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();
  await expect(page.getByText(TIME_OVER)).toBeHidden();
  await page.clock.fastForward('01:00');
  await expect(page.getByText(TIME_OVER)).toBeVisible();
  await looksRight(page);
});

test('a renewal without an answer is said at most 15 seconds after the page woke up', async ({ page }) => {
  await page.clock.install();
  await signIn(page, 'Ben', 'cars/new');
  await page.route('**/token', () => undefined); // never answered
  const asked = renewals(page);
  await page.clock.pauseAt(Date.now() + 2 * 3600 * 1000);
  await expect.poll(() => asked.length).toBe(1);
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();
  await page.clock.runFor(15_000);
  await expect(page.getByText(TIME_OVER)).toBeVisible();
});

test('a renewal without an answer is said at most 15 seconds after the token has ended', async ({ page }) => {
  await page.clock.install();
  const first = nextTokens(page, 'authorization_code');
  await signIn(page, 'Ben', 'cars/new');
  const end = endOf((await first).access_token);
  await page.route('**/token', () => undefined); // never answered
  const asked = renewals(page);
  await page.clock.pauseAt((await now(page)) + 1000);
  // Second by second as in a page that stays awake: a jump would move the moments at which the library looks at its clock
  await page.clock.runFor(end - (await now(page)));
  await expect.poll(() => asked.length).toBeGreaterThan(0); // an hour passes in a moment, and the request is reported later
  await expect(page.getByRole('heading', { name: 'Add a car' })).toBeVisible();
  await expect(page.getByText(TIME_OVER)).toBeHidden();
  await page.clock.runFor(15_000);
  await expect(page.getByText(TIME_OVER)).toBeVisible();
});
