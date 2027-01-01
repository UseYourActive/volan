import type { Page } from '@playwright/test';
import type { components } from '../src/app/core/api/generated/garage-v1';
import { PAPERS } from './deadlines';

type Reminder = components['schemas']['Reminder'];

export const REMINDERS = '**/garage/v1/reminders';

const of = (papers: (typeof PAPERS)[keyof typeof PAPERS]): Reminder[] =>
  papers
    .filter(({ daysLeft }) => Math.abs(daysLeft) <= 30)
    .map((deadline) => ({ reminderId: crypto.randomUUID(), ...deadline }));

/** Two reminders, the soonest first: a part of the insurance of one car, and the vignette of the other one. */
export const TWO = of([...PAPERS.parts, ...PAPERS.soon]);

/** From the next question on the service answers this, whoever asks. */
export async function remindOf(page: Page, reminders: Reminder[]): Promise<void> {
  await page.unroute(REMINDERS);
  await page.route(REMINDERS, (route) => route.fulfill({ json: { reminders } }));
}

export async function failToRemind(page: Page): Promise<void> {
  await page.unroute(REMINDERS);
  await page.route(REMINDERS, (route) =>
    route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"code":"SYSTEM_UNAVAILABLE"}' }),
  );
}
