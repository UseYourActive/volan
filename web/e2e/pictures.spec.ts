import { expect, type Page, type TestInfo } from '@playwright/test';
import { measure, test } from './design';
import { answerWith, DEADLINES, PAPERS } from './deadlines';
import { failToRemind, remindOf, TWO } from './reminders';
import { chooseLanguage, expectTheLook, openAccount, signIn, fieldOf } from './pages';

/** The pictures a person or the designer looks at: npm run pictures, then test-results/pictures */
test.skip(!process.env['PICTURES'], 'only when asked for');
test.slow(); // the detector takes about a second for each picture in light and in dark

/** Takes the picture, and lets the design detector measure what is on it, in light and in dark. */
const camera =
  (page: Page, devtools: number, info: TestInfo) =>
  async (name: string, fullPage = false): Promise<void> => {
    const path = `test-results/pictures/${name}-${info.project.name}.png`;
    await page.screenshot({ path, animations: 'disabled', fullPage });
    await expectTheLook(page);
    await measure(page, devtools, info, name);
  };

test('pictures of every page', async ({ page, devtools }, info) => {
  const take = camera(page, devtools, info);
  await page.goto('/app/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await take('welcome');
  await page.getByText('Put Volan on the home screen').click();
  await take('home-screen-help');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('home-screen-help-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('home-screen-help-bg');
  await chooseLanguage(page, 'English');
  await page.goto('/app/signed-in?error=access_denied');
  await expect(page.getByRole('button', { name: 'Choose another account' })).toBeVisible();
  await take('refused');
  await page.goto('/app/signed-in?error=sign_in_ended');
  await expect(page.getByText('You were not signed in.')).toBeVisible();
  await take('sign-in-ended');
  await chooseLanguage(page, 'Български');
  await expect(page.getByText('Не влязохте във Volan.')).toBeVisible();
  await take('sign-in-ended-bg');
  await chooseLanguage(page, 'English');
  await signIn(page, 'Anna');
  await chooseLanguage(page, 'Български');
  await expect(page.getByText('20 коли')).toBeVisible();
  await take('cars-bg');
  await page.goto('/app/nothing-here');
  await expect(page.getByRole('link', { name: 'Към колите ви' })).toBeVisible();
  await take('not-found-bg');
});

test('pictures of the cars', async ({ page, devtools }, info) => {
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', 'cars');
  await expect(page.getByText('20 cars')).toBeVisible();
  await take('cars');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('cars-dark');
});

test('pictures of what ends next', async ({ page, devtools, allowed }, info) => {
  allowed.push(/Failed to load resource/); // the refused list
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', '');
  await expect(page.getByText('20 papers')).toBeVisible();
  await take('next-many', true);
  for (const [state, papers] of Object.entries(PAPERS)) {
    await answerWith(page, papers);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Your cars' })).toBeVisible();
    await take(`next-${state}`, true);
  }
  await answerWith(page, PAPERS.ended);
  await page.reload();
  await expect(page.getByText('4 papers')).toBeVisible();
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('next-ended-dark', true);
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('next-ended-bg', true);
  await chooseLanguage(page, 'English');
  await answerWith(page, [], []);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Add a car' })).toBeVisible();
  await take('next-no-cars');
  await page.unroute(DEADLINES);
  await page.route(DEADLINES, (route) =>
    route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"code":"SYSTEM_UNAVAILABLE"}' }),
  );
  await page.reload();
  await expect(page.getByRole('alert')).toBeVisible();
  await take('next-failed');
});

test('pictures of reminders', async ({ page, devtools, allowed }, info) => {
  allowed.push(/Failed to load resource/); // the refused ones
  const take = camera(page, devtools, info);
  await answerWith(page, PAPERS.soon);
  await remindOf(page, TWO);
  await signIn(page, 'Sam', '');
  await expect(page.getByRole('heading', { name: 'Reminders' })).toBeVisible();
  await take('reminders');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('reminders-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('reminders-bg');
  await chooseLanguage(page, 'English');
  await page.route('**/garage/v1/reminders/*/seen', (route) =>
    route.fulfill({ status: 404, contentType: 'application/problem+json', body: '{"code":"REMINDER_NOT_FOUND"}' }),
  );
  const seen = page.getByRole('button', { name: /^Seen/ });
  await seen.first().click();
  await expect(page.getByRole('alert')).toBeVisible();
  await take('reminders-refused');
  await page.unroute('**/garage/v1/reminders/*/seen');
  await page.route('**/garage/v1/reminders/*/seen', (route) => route.fulfill({ status: 204 }));
  await seen.first().click();
  await expect(seen).toHaveCount(1);
  await take('reminders-seen');
  await failToRemind(page);
  await page.reload();
  await expect(page.getByText('The reminders could not be read')).toBeVisible();
  await take('reminders-failed');
});

test('pictures of the menu and of a list without cars', async ({ page, devtools }, info) => {
  const take = camera(page, devtools, info);
  await signIn(page, 'Sam', 'cars');
  await expect(page.getByText('There is no car in your list.')).toBeVisible();
  await take('no-car');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('no-car-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('no-car-bg');
  await openAccount(page);
  await take('account-bg');
});

test('pictures of a new car', async ({ page, devtools }, info) => {
  const take = camera(page, devtools, info);
  // Not as Anna: other tests count her cars
  await signIn(page, 'Ben', 'cars/new');
  await expect(page.getByLabel('Name')).toBeVisible();
  await take('new-car');
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText('Write a name for the car.')).toBeVisible();
  await take('new-car-wrong');
  await page.getByLabel('Name').fill('Family car');
  await page.getByLabel('Year').fill('18');
  await page.reload(); // brings back what was typed as after a sign-in that ran out
  await expect(page.getByText('We kept what you typed.')).toBeVisible();
  await take('new-car-kept');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('new-car-kept-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('new-car-kept-bg');
  await chooseLanguage(page, 'English');
  await page.getByRole('button', { name: 'Discard what you typed' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await take('new-car-discard');
  await page.getByRole('button', { name: 'Keep it' }).click();
  await page.getByLabel('Year').fill('');
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText('was added')).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await take('car-added');
});

test('pictures of choosing make and model', async ({ page, devtools, allowed }, info) => {
  allowed.push(/Failed to load resource/); // the lists that are refused
  const take = camera(page, devtools, info);
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill('Family car');
  await fieldOf(page, 'Make').fill('m');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(2);
  await take('new-car-makes');
  await fieldOf(page, 'Make').fill('bmw');
  await page.getByRole('option', { name: 'BMW' }).click();
  await fieldOf(page, 'Model (optional)').click();
  await expect(page.getByRole('option', { name: '2 Series Active Tourer' })).toBeVisible();
  await take('new-car-models');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('new-car-models-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('option', { name: '2 Series Active Tourer' }).click();
  await take('new-car-chosen');
  await fieldOf(page, 'Make').fill('Toyotta');
  await page.getByRole('button', { name: 'Add the car' }).click();
  await expect(page.getByText('Choose from the list, or leave the field empty.')).toBeVisible();
  await take('new-car-not-in-list');
  await chooseLanguage(page, 'Български');
  await take('new-car-not-in-list-bg');
  await chooseLanguage(page, 'English');
  await page.route('**/garage/v1/makes', (route) =>
    route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"code":"SYSTEM_UNAVAILABLE"}' }),
  );
  await fieldOf(page, 'Make').fill('');
  await page.reload();
  await expect(page.getByText('The list could not be loaded.')).toBeVisible();
  await take('new-car-no-lists', true);
});

test('the picture of a car with a make from before the lists', async ({ page, devtools }, info) => {
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', 'cars');
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('40 cars')).toBeVisible();
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('45 cars')).toBeVisible();
  await page.getByRole('row').last().getByRole('link').click();
  await page.getByRole('link', { name: 'Change the car' }).click();
  await expect(fieldOf(page, 'Make')).toHaveValue('Toyotta');
  await expect(page.getByText('This is not in the list.')).toBeVisible();
  await take('edit-car-old-make');
});

test('pictures of one car and its form', async ({ page, devtools }, info) => {
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', 'cars');
  const open = (name: string) => page.getByRole('link', { name, exact: true }).first().click();
  await open('Trailer');
  await expect(page.getByText('Only the name is known')).toBeVisible();
  await take('car-only-name');
  await page.getByRole('link', { name: 'All cars' }).click();
  await open('Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkwagens');
  await expect(page.getByRole('definition')).toHaveCount(5);
  await take('car-longest-name');
  await page.getByRole('link', { name: 'All cars' }).click();
  await open('Family car');
  await expect(page.getByRole('definition')).toHaveCount(5);
  await take('car');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('car-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('link', { name: 'Change the car' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('Family car');
  await take('edit-car');
  await page.getByLabel('Year').fill('1');
  await page.getByRole('combobox', { name: 'Fuel' }).click();
  await expect(page.getByRole('option', { name: 'CNG' })).toBeVisible();
  await take('edit-car-fuel');
  await page.getByRole('option', { name: 'CNG' }).click();
  await chooseLanguage(page, 'Български');
  await page.getByRole('button', { name: 'Запази промените' }).click();
  await expect(page.getByText(/Напишете година/)).toBeVisible();
  await take('edit-car-wrong-bg');
});

test('pictures of the papers of a car', async ({ page, devtools }, info) => {
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', 'cars');
  await page
    .getByRole('link', { name: /^Old van/ })
    .first()
    .click();
  await expect(page.getByRole('link', { name: 'Renew the inspection' })).toBeVisible();
  await take('papers');
  await page.getByText('Earlier papers (3)').click();
  await expect(page.getByText('3 papers', { exact: true })).toBeVisible();
  await take('papers-earlier', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('papers-earlier-dark', true);
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('papers-earlier-bg', true);
  await chooseLanguage(page, 'English');
  await page.getByRole('link', { name: 'Renew the insurance' }).click();
  await expect(page.getByText(/^It ends on/)).toBeVisible();
  await take('renew-paper');
  await page.getByText('More', { exact: true }).click();
  await page.getByLabel('Last day').fill('2020-01-01');
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByText(/or a later day/)).toBeVisible();
  await take('renew-paper-wrong');
  await page.getByRole('link', { name: 'Back to the car' }).click();
  await page.getByRole('link', { name: 'Insurance', exact: true }).click();
  await expect(page.getByLabel('Note')).toHaveValue('Paid in two parts');
  await take('edit-paper');
  await page.getByRole('button', { name: 'Delete the paper' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await take('delete-paper');
});

test('pictures of the line of twelve months', async ({ page, devtools, allowed }, info) => {
  allowed.push(/Failed to load resource/); // the refused papers
  const take = camera(page, devtools, info);
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00+02:00'));
  await signIn(page, 'Anna', 'cars');
  const papers = (...days: string[]) =>
    days.map((validUntil, i) => ({
      ...{
        paperId: `00000000-0000-4000-8000-00000000000${i}`,
        kind: ['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX'][i],
      },
      ...{ validFrom: '2026-01-01', validUntil, current: true },
    }));
  let answer: { status?: number; json: object } = { json: { papers: [] } };
  await page.route('**/cars/*/papers?**', (route) => route.fulfill(answer));
  await page
    .getByRole('link', { name: /^Old van/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Papers' })).toBeVisible();
  const states = {
    none: papers(),
    week: papers('2027-01-10', '2027-01-08', '2027-01-06', '2027-01-04'),
    spread: papers('2027-03-04', '2027-06-27', '2026-12-28', '2027-10-31'),
    later: papers('2027-12-30', '2028-12-30'),
  };
  for (const [state, all] of Object.entries(states)) {
    answer = { json: { papers: all } };
    await page.reload();
    await expect(page.getByRole('listitem')).toHaveCount(8); // four kinds and four expenses
    await take(`car-${state}`, true);
  }
  answer = { json: { papers: states.week } };
  await page.reload();
  await expect(page.getByText('4 days', { exact: true })).toBeVisible();
  await chooseLanguage(page, 'Български');
  await take('car-week-bg', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('car-week-bg-dark', true);
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'English');
  answer = { status: 503, json: { code: 'SYSTEM_UNAVAILABLE' } };
  await page.reload();
  await expect(page.getByRole('alert')).toBeVisible();
  await take('car-papers-failed', true);
  await page.route('**/cars/*/papers?**', () => undefined); // never answered
  await page.reload();
  await expect(page.getByText('Looking up what ends next')).toBeVisible();
  await take('car-papers-loading');
});

test('pictures of an insurance and a tax in parts', async ({ page, devtools, allowed }, info) => {
  allowed.push(/Failed to load resource/); // the refused proposal
  const take = camera(page, devtools, info);
  await signIn(page, 'Ben', 'cars/new');
  const name = `Car in parts ${info.project.name}`;
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add the car' }).click();
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Add an insurance' }).click();
  await page.getByLabel('Insurer').pressSequentially('бул');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(2);
  await take('new-insurance-insurers');
  await page.getByRole('option', { name: 'Бул Инс' }).click();
  await page.getByLabel('First day').fill('2026-04-01');
  await page.getByText('4 parts', { exact: true }).click();
  await expect(page.getByText(/^To pay until .* 1 January 2027/)).toBeVisible();
  await take('new-insurance');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('new-insurance-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('new-insurance-bg');
  await chooseLanguage(page, 'English');
  await page.getByText('More', { exact: true }).click();
  await expect(page.getByLabel('Part 4, to pay until')).toBeVisible();
  await take('new-insurance-more', true);
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await page.getByRole('link', { name: 'Add a tax' }).click();
  await expect(page.getByText(/^To pay until/)).toBeVisible();
  await take('new-tax');
  await page.getByText('In two parts', { exact: true }).click();
  await expect(page.getByText(/^To pay until .* and/)).toBeVisible();
  await page.getByText('More', { exact: true }).click();
  await take('new-tax-more', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('new-tax-more-dark', true);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByRole('button', { name: /^Paid: / })).toHaveCount(5);
  await page
    .getByRole('button', { name: /^Paid: / })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /^Take back: / })).toBeVisible();
  await take('papers-parts', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('papers-parts-dark', true);
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('papers-parts-bg', true);
  await chooseLanguage(page, 'English');
  await page.route('**/paper-proposal?**', (route) => route.fulfill({ status: 503, json: {} }));
  await page.getByRole('link', { name: 'Renew the insurance' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await take('new-insurance-failed');
});

test('pictures of the form of a vignette', async ({ page, devtools, allowed }, info) => {
  allowed.push(/Failed to load resource/); // the refused proposal
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', 'cars');
  await page
    .getByRole('link', { name: /^Old van/ })
    .first()
    .click();
  await page.getByRole('link', { name: 'Add a vignette' }).click();
  await expect(page.getByLabel('Last day')).toBeVisible();
  await take('new-vignette');
  await page.getByRole('button', { name: 'Add the paper' }).click();
  await expect(page.getByText('Choose for how long')).toBeVisible();
  await take('new-vignette-wrong');
  await page.getByLabel('First day').fill('2027-03-10');
  await page.getByText('Weekend', { exact: true }).click();
  await expect(page.getByLabel('Last day')).toHaveValue('2027-03-14');
  await take('new-vignette-weekend');
  await page.getByText('Day', { exact: true }).click();
  await expect(page.getByLabel('Last day')).toHaveValue('2027-03-10');
  await take('new-vignette-day');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('new-vignette-day-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('new-vignette-day-bg');
  await chooseLanguage(page, 'English');
  await page.reload(); // brings back what was chosen as after a sign-in that ran out
  await expect(page.getByText('We kept what you typed.')).toBeVisible();
  await take('new-vignette-kept');
  await chooseLanguage(page, 'Български');
  await take('new-vignette-kept-bg');
  await chooseLanguage(page, 'English');
  await page.route('**/paper-proposal?**', () => undefined); // never answered
  await page.getByText('Month', { exact: true }).click();
  await expect(page.getByText('Working out the days')).toBeVisible();
  await take('new-vignette-slow');
  await page.unroute('**/paper-proposal?**');
  await page.route('**/paper-proposal?**', (route) => route.fulfill({ status: 503, json: {} }));
  await page.getByText('Week', { exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await take('new-vignette-failed');
});

test('pictures of the form of an inspection', async ({ page, devtools }, info) => {
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', 'cars');
  await page
    .getByRole('link', { name: /^Old van/ })
    .first()
    .click();
  await page.getByRole('link', { name: 'Renew the inspection' }).click();
  await expect(page.getByLabel('Next inspection until')).toBeVisible();
  await take('renew-inspection');
  await page.getByText('Passed', { exact: true }).click();
  await expect(page.getByLabel('Next inspection until')).not.toHaveValue('');
  await page.getByText('More', { exact: true }).click();
  await take('renew-inspection-more', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('renew-inspection-more-dark', true);
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('renew-inspection-bg', true);
  await page.getByText('Нова кола', { exact: false }).click();
  await take('new-car-inspection-bg');
  await page.reload();
  await expect(page.getByText('Запазихме')).toBeVisible();
  await take('new-car-inspection-kept-bg');
  await chooseLanguage(page, 'English');
  await take('new-car-inspection-kept');
  await page.getByRole('link', { name: 'Back to the car' }).click();
  await page.getByRole('link', { name: 'Inspection', exact: true }).click();
  await expect(page.getByLabel('Station')).toHaveValue('Example Station');
  await take('edit-inspection', true);
  await page.goto(page.url().replace(/papers\/.*$/, 'papers/new'));
  await expect(page.getByText('Choose what kind of paper')).toBeVisible();
  await take('new-paper-kinds');
});

test('pictures of the fills of a car', async ({ page, devtools, allowed }, info) => {
  allowed.push(/Failed to load resource/); // the refused kilometres
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', 'cars');
  await page
    .getByRole('link', { name: /^Old van/ })
    .first()
    .click();
  await page.getByRole('link', { name: 'Fuel and consumption' }).click();
  await expect(page.getByText('20 fills')).toBeVisible();
  await take('fuel', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('fuel-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('fuel-bg');
  await page.getByRole('link', { name: 'Запиши зареждане' }).click();
  await expect(page.getByLabel('Километри')).toBeVisible();
  await take('new-fill-bg');
  await page.getByRole('button', { name: 'Запиши зареждането' }).click();
  await expect(page.getByText(/Напишете цели километри/)).toBeVisible();
  await take('new-fill-wrong-bg', true);
  await chooseLanguage(page, 'English');
  await page.getByLabel('Kilometres').fill('8465');
  await page.getByLabel('Kilograms').fill('12,3');
  await page.getByLabel('Price in euro').fill('16,85');
  await expect(page.getByText(/^Check:/)).toBeVisible();
  await take('new-fill');
  await page.getByRole('button', { name: 'Note the fill' }).click();
  await expect(page.getByText(/does not fit your other fills/)).toBeVisible();
  await take('new-fill-refused', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('new-fill-refused-dark', true);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('link', { name: 'Back to the fills' }).click();
  await page.getByRole('table').getByRole('link').first().click();
  await expect(page.getByRole('button', { name: 'Delete the fill' })).toBeVisible();
  await take('edit-fill', true);
  await page.getByRole('button', { name: 'Delete the fill' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await take('delete-fill');
});

test('pictures of the expenses of a car', async ({ page, devtools, allowed }, info) => {
  allowed.push(/Failed to load resource/); // the refused list
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', 'cars');
  await page
    .getByRole('link', { name: /^Old van/ })
    .first()
    .click();
  await page.getByRole('link', { name: 'Expenses and service history' }).click();
  await expect(page.getByText('20 expenses')).toBeVisible();
  await take('expenses', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('expenses-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('link', { name: 'Service history', exact: true }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await chooseLanguage(page, 'Български');
  await take('history-bg');
  await page.getByRole('link', { name: 'Запиши разход' }).click();
  await expect(page.getByLabel('За какво е')).toBeVisible();
  await take('new-expense-bg', true);
  await page.getByRole('button', { name: 'Запиши разхода' }).click();
  await expect(page.getByText('Изберете вида на разхода.')).toBeVisible();
  await take('new-expense-wrong-bg', true);
  await chooseLanguage(page, 'English');
  await page.getByRole('combobox', { name: 'Kind' }).click();
  await page.getByRole('option', { name: 'Repair' }).click();
  await take('new-expense-repair', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('new-expense-repair-dark', true);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('link', { name: 'Back to the expenses' }).click();
  await page.getByRole('table').getByRole('link').first().click();
  await expect(page.getByRole('button', { name: 'Delete the expense' })).toBeVisible();
  await take('edit-expense', true);
  await page.getByRole('button', { name: 'Delete the expense' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await take('delete-expense');
  await page.getByRole('button', { name: 'Keep it' }).click();
  await page.route('**/expenses?**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"code":"SYSTEM_UNAVAILABLE"}' }),
  );
  await page.getByRole('link', { name: 'Back to the expenses' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await take('expenses-failed');
  await page.unroute('**/expenses?**');
  await page.goto('/app/cars');
  await page.getByRole('link', { name: 'Trailer', exact: true }).first().click();
  await page.getByRole('link', { name: 'Expenses and service history' }).click();
  await expect(page.getByText('There are no expenses yet.')).toBeVisible();
  await take('expenses-empty');
});

test('pictures of what a car costs', async ({ page, devtools, allowed }, info) => {
  allowed.push(/Failed to load resource/); // the refused answer
  const take = camera(page, devtools, info);
  await signIn(page, 'Anna', 'cars');
  await page
    .getByRole('link', { name: /^Old van/ })
    .first()
    .click();
  const open = (name: string) => page.getByRole('link', { name, exact: true }).click();
  await open('What the car costs');
  await expect(page.getByText('in the last 12 months')).toBeVisible();
  await take('costs', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('costs-dark', true);
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseLanguage(page, 'Български');
  await take('costs-bg', true);
  await chooseLanguage(page, 'English');

  // Ten years with a large sum, as the service would answer
  const byMonth = Array.from({ length: 120 }, (_, i) => ({
    month: `${2017 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
    totalCents: i % 7 === 3 ? 0 : 4000 + ((i * 7919) % 31) * 1700,
  }));
  const sum = byMonth.reduce((cents, { totalCents }) => cents + totalCents, 0);
  const costs = { from: '1977-01-01', to: '2026-12-31', totalCents: sum, byMonth };
  await page.route('**/costs?**', (route) =>
    route.fulfill({
      json: {
        ...{
          ...costs,
          byKind: [
            { kind: 'FUEL', totalCents: sum - 90_000 },
            { kind: 'INSURANCE', totalCents: 90_000 },
          ],
        },
        ...{ kilometres: 189_330, centsPer100Km: Math.round((sum * 100) / 189_330) },
      },
    }),
  );
  await open('Everything');
  await expect(page.getByText('in all')).toBeVisible();
  await take('costs-ten-years');
  await page.emulateMedia({ colorScheme: 'dark' });
  await take('costs-ten-years-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.unroute('**/costs?**');
  const taxInMay = byMonth.slice(-12).map(({ month }, i) => ({ month, totalCents: i === 4 ? 4000 : 0 }));
  await page.route('**/costs?**', (route) =>
    route.fulfill({
      json: { ...costs, totalCents: 4000, byKind: [{ kind: 'TAX', totalCents: 4000 }], byMonth: taxInMay },
    }),
  );
  await open('Last year');
  await expect(page.getByText('needs two different readings')).toBeVisible();
  await take('costs-without-kilometres');
  await page.unroute('**/costs?**');
  await page.route('**/costs?**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"code":"SYSTEM_UNAVAILABLE"}' }),
  );
  await open('This year');
  await expect(page.getByRole('alert')).toBeVisible();
  await take('costs-failed');
  await page.unroute('**/costs?**');
  await page.goto('/app/cars');
  await page.getByRole('link', { name: 'Trailer', exact: true }).first().click();
  await open('What the car costs');
  await expect(page.getByText('Nothing was paid in this time.')).toBeVisible();
  await take('costs-empty');
});

test('pictures of an archived car', async ({ page, devtools }, info) => {
  const take = camera(page, devtools, info);
  await signIn(page, 'Ben', 'cars/new');
  await page.getByLabel('Name').fill('Sold car');
  await page.getByLabel('Number plate').fill('TEST 003');
  await page.getByRole('button', { name: 'Add the car' }).click();
  await page.getByRole('link', { name: 'Sold car' }).first().click();
  await page.getByRole('button', { name: 'Archive the car' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await take('archive-question');
  await page.getByRole('dialog').getByRole('button', { name: 'Archive the car' }).click();
  await expect(page.getByRole('button', { name: 'Bring back' })).toBeVisible();
  await take('car-archived');
  await page.goto(`${page.url()}/edit`);
  await expect(page.getByRole('button', { name: 'Bring back' })).toBeVisible();
  await take('edit-car-archived');
  await page.getByRole('button', { name: 'Bring back' }).click();
  await expect(page.getByLabel('Name')).toBeVisible();
  await take('edit-car-back');
  await page.goto('/app/cars/archived');
  await expect(page.getByRole('heading', { name: 'Archived cars' })).toBeVisible();
  await take('cars-archived');
});

test('a picture of a car that does not exist', async ({ page, devtools }, info) => {
  await signIn(page, 'Anna', 'cars/unknown');
  await expect(page.getByRole('alert')).toBeVisible();
  await camera(page, devtools, info)('car-unknown');
});

test('a picture of the sign-in while it is being opened', async ({ page, devtools }, info) => {
  await page.route('**/.well-known/openid-configuration', () => undefined); // never answered
  await page.goto('/app/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Opening the sign-in')).toBeVisible();
  await camera(page, devtools, info)('opening');
});
