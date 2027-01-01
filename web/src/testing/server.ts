import { provideRouter, withComponentInputBinding } from '@angular/router';
import { SETTINGS } from '../app/core/settings';
import type { Car, Costs, Deadline, Expense, Fill, Paper, Reminder } from '../app/core/api/api';

/** The surroundings of a component in a test. The real sign-in is never asked. */
export const surroundings = [
  provideRouter([{ path: '**', children: [] }], withComponentInputBinding()),
  { provide: SETTINGS, useValue: { signIn: { authority: 'http://login', clientId: 'web' } } },
];

export const car = (changes: Partial<Car> = {}): Car => ({
  carId: '3f0d6c1e-1111-4222-8333-444455556666',
  name: 'Family car',
  plate: 'TEST 001',
  createdAt: '2026-05-01T10:00:00Z',
  ...changes,
});

export const paper = (changes: Partial<Paper> = {}): Paper => ({
  paperId: '5f0d6c1e-1111-4222-8333-444455556666',
  kind: 'INSURANCE',
  validFrom: '2026-04-01',
  validUntil: '2027-03-31',
  current: true,
  ...changes,
});

/** The end of a paper, when the changes say nothing else. */
export const deadline = (changes: Partial<Deadline> = {}): Deadline => ({
  carId: car().carId,
  carName: 'Family car',
  paperId: paper().paperId,
  kind: 'INSURANCE',
  validUntil: '2027-03-31',
  dueOn: changes.validUntil ?? '2027-03-31',
  reason: 'END',
  daysLeft: 90,
  ...changes,
});

/** An insurance that ends in a week, when the changes say nothing else. */
export const reminder = (changes: Partial<Reminder> = {}): Reminder => ({
  reminderId: '9f0d6c1e-1111-4222-8333-444455556666',
  ...deadline({ validUntil: '2027-01-07', daysLeft: 7 }),
  ...changes,
});

export const fill = (changes: Partial<Fill> = {}): Fill => ({
  fillId: '7f0d6c1e-1111-4222-8333-444455556666',
  filledOn: '2026-12-28',
  odometerKm: 84650,
  fuel: 'PETROL',
  amountMilli: 45500,
  totalCents: 6240,
  full: true,
  missedBefore: false,
  ...changes,
});

export const expense = (changes: Partial<Expense> = {}): Expense => ({
  expenseId: '8f0d6c1e-1111-4222-8333-444455556666',
  kind: 'MAINTENANCE',
  spentOn: '2026-12-18',
  totalCents: 18000,
  title: 'Oil and filters',
  odometerKm: 83250,
  workshop: 'Example Garage',
  ...changes,
});

export const costs = (changes: Partial<Costs> = {}): Costs => ({
  from: '2026-11-01',
  to: '2027-01-15',
  totalCents: 91200,
  byKind: [
    { kind: 'REPAIR', totalCents: 61200 },
    { kind: 'FUEL', totalCents: 30000 },
  ],
  byMonth: [
    { month: '2026-11', totalCents: 61200 },
    { month: '2026-12', totalCents: 0 },
    { month: '2027-01', totalCents: 30000 },
  ],
  kilometres: 6080,
  centsPer100Km: 1500,
  ...changes,
});

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** 204, what a deletion answers. */
export const nothing = (): Response => new Response(null, { status: 204 });

const entry = (key: string, name: string, ...searchNames: string[]) => ({ key, name, searchNames });
const MAKES = [
  entry('audi', 'Audi', 'Ауди'),
  entry('renault', 'Renault', 'Рено'),
  entry('skoda', 'Škoda', 'Шкода'),
  entry('toyota', 'Toyota', 'Тойота'),
];
const MODELS: Record<string, ReturnType<typeof entry>[]> = {
  audi: [entry('a3', 'A3'), entry('a4', 'A4')],
  renault: [entry('clio', 'Clio', 'Клио')],
  skoda: [entry('octavia', 'Octavia', 'Октавия')],
  toyota: [entry('corolla', 'Corolla', 'Корола'), entry('yaris', 'Yaris', 'Ярис')],
};

/** The answer to a question for the lists of makes and models, and nothing for every other question. */
export function lists({ url }: Request): Response | undefined {
  const match = /\/garage\/v1\/makes(?:\/([^/]+)\/models)?$/.exec(new URL(url).pathname);
  if (!match) return undefined;
  return json(match[1] ? { models: MODELS[match[1]] } : { makes: MAKES });
}

/** Answers the calls of a test one after the other, and keeps what was asked. The lists of makes come by themselves. */
export function server(...answers: (Response | Error | Promise<Response>)[]): Request[] {
  const asked: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: Request) => {
      const list = lists(input);
      if (list) return Promise.resolve(list);
      asked.push(input);
      const next = answers.shift();
      if (!next) return Promise.reject(new Error(`Nobody expected ${input.url}`));
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    }),
  );
  return asked;
}

/** Until everything that was asked is answered and drawn. An answer passes through several promises on its way. */
export async function settled(fixture: { whenStable(): Promise<unknown> }): Promise<void> {
  for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done));
  await fixture.whenStable();
}
