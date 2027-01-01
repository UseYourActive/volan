import type { Page } from '@playwright/test';
import type { components } from '../src/app/core/api/generated/garage-v1';

type Deadlines = components['schemas']['Deadlines'];
type Paper = Deadlines['papers'][number];

export const DEADLINES = '**/garage/v1/deadlines';
const FAMILY = { carId: '3f0d6c1e-1111-4222-8333-444455556666', carName: 'Family car' };
const VAN = {
  carId: '4f0d6c1e-1111-4222-8333-444455556666',
  carName: 'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkwagens',
};

const paper = (of: typeof VAN, kind: Paper['kind'], validUntil: string, daysLeft: number): Paper => ({
  ...of,
  paperId: crypto.randomUUID(),
  kind,
  validUntil,
  dueOn: validUntil,
  reason: 'END',
  daysLeft,
});
/** A part of it that is not paid. */
const part = (of: Paper, dueOn: string, daysLeft: number): Paper => ({ ...of, dueOn, reason: 'PAYMENT', daysLeft });
const LATER = [paper(VAN, 'INSURANCE', '2027-03-31', 90), paper(VAN, 'TAX', '2027-06-30', 181)];
const SOON = [paper(FAMILY, 'VIGNETTE', '2027-01-12', 12), ...LATER];

const INSURANCE = paper(VAN, 'INSURANCE', '2027-03-31', 90);
/** What the service says on 31 December 2026, by what is most urgent. */
export const PAPERS = {
  ended: [paper(FAMILY, 'INSPECTION', '2026-12-28', -3), ...SOON],
  soon: SOON,
  later: LATER,
  /** One of last year's tax was missed, one of the insurance is due soon; the insurance itself ends later. */
  parts: [
    part(paper(FAMILY, 'TAX', '2026-12-31', 0), '2026-10-31', -61),
    part(INSURANCE, '2027-01-10', 10),
    INSURANCE,
  ],
  none: [],
} satisfies Record<string, Paper[]>;

const KINDS = ['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX'] as const;
/** Two cars, and the kinds that these papers do not have. */
const carsWith = (papers: Paper[]): Deadlines['cars'] =>
  [FAMILY, VAN].map(({ carId, carName }) => ({
    carId,
    name: carName,
    missing: KINDS.filter((kind) => !papers.some((p) => p.carId === carId && p.kind === kind)),
  }));

/** From the next question on the service answers this, whoever asks. */
export async function answerWith(page: Page, papers: Paper[], cars = carsWith(papers)): Promise<void> {
  await page.unroute(DEADLINES);
  await page.route(DEADLINES, (route) => route.fulfill({ json: { papers, cars } satisfies Deadlines }));
}
