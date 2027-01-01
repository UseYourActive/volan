import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { car, json, paper, settled, surroundings } from './server';
import type { Paper, PaperProposal } from '../app/core/api/api';
import { SignIn } from '../app/core/sign-in/sign-in';
import { Language } from '../app/core/texts/language';
import EditPaperPage from '../app/features/papers/edit-paper-page';
import NewPaperPage from '../app/features/papers/new-paper-page';

type Answer = Response | Promise<Response>;
const DAYS: Record<string, Partial<PaperProposal>> = {
  MONTH: { validUntil: '2027-04-09', priceCents: 1990 },
  WEEK: { validUntil: '2027-03-16', priceCents: 1000 },
  WEEKEND: { validFrom: '2027-03-12', validUntil: '2027-03-14', priceCents: 660 },
  DAY: { validUntil: '2027-03-11', priceCents: 530 },
  PASSED: { validUntil: '2028-03-09' },
  NOT_YET_INSPECTED: { validUntil: '2030-03-09' },
};
const DEFAULT = (asked: URLSearchParams): Answer =>
  json({ validFrom: asked.get('from'), ...DAYS[asked.get('sort') ?? asked.get('result') ?? ''] });

interface Garage {
  propose?: (asked: URLSearchParams) => Answer;
  save?: () => Response;
  known?: Paper;
  /** Of the car; null is not known. */
  year?: number | null;
}

/** What a person said about a paper, without what the service added. */
export const saidOf = (known: Paper): Record<string, unknown> =>
  Object.fromEntries(Object.entries(known).filter(([name]) => name !== 'paperId' && name !== 'current'));

/** Both pages with a garage that answers by address, because a form asks for proposals whenever something changes. */
export function garage({
  propose = DEFAULT,
  save = () => json(paper(), 201),
  known = paper(),
  year = 2015,
}: Garage = {}) {
  const questions: Record<string, string>[] = [];
  const sent: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: Request): Promise<Response> => {
      const { pathname, searchParams } = new URL(input.url);
      if (input.method !== 'GET') {
        sent.push(input);
        return Promise.resolve(save());
      }
      if (pathname.endsWith('/papers')) return Promise.resolve(json({ papers: [known] }));
      if (!pathname.endsWith('/paper-proposal')) return Promise.resolve(json(car(year === null ? {} : { year })));
      questions.push(Object.fromEntries(searchParams));
      return Promise.resolve(propose(searchParams));
    }),
  );

  const show = async (address?: { kind?: string; from?: string; sort?: string }, language = 'en') => {
    TestBed.resetTestingModule();
    document.body.replaceChildren();
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    vi.spyOn(TestBed.inject(SignIn), 'drafts').mockReturnValue('draft:ben:');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const fixture = address ? TestBed.createComponent(NewPaperPage) : TestBed.createComponent(EditPaperPage);
    const values = address ? { ...address } : { paperId: known.paperId };
    for (const [name, value] of Object.entries({ carId: car().carId, ...values }))
      fixture.componentRef.setInput(name, value);
    fixture.autoDetectChanges();
    const page = fixture.nativeElement as HTMLElement;
    document.body.append(page); // only what is in the page can have the focus
    await settled(fixture);
    const field = (name: string) => {
      const found = page.querySelector<HTMLInputElement>(`[name=${name}]`);
      if (!found) throw new Error(`there is no field ${name}`);
      return found;
    };
    return {
      page,
      navigate,
      field,
      value: (name: string) => field(name).value,
      chosen: () => page.querySelector<HTMLInputElement>('input:checked')?.value,
      type: async (name: string, text: string) => {
        field(name).value = text;
        field(name).dispatchEvent(new Event('input', { bubbles: true }));
        await settled(fixture);
      },
      choose: async (value: string) => {
        page.querySelector<HTMLInputElement>(`input[value=${value}]`)?.click();
        await settled(fixture);
      },
      more: async () => {
        const details = page.querySelector('details');
        if (!details) throw new Error('there is no "More"');
        details.open = true;
        details.dispatchEvent(new Event('toggle'));
        await settled(fixture);
      },
      send: async () => {
        page.querySelector('form')?.dispatchEvent(new Event('submit'));
        await settled(fixture);
      },
      labels: () => [...page.querySelectorAll('legend, mat-label')].map((label) => (label.textContent ?? '').trim()),
      settled: () => settled(fixture),
    };
  };
  return { questions, sent, show, body: async () => (await sent.at(-1)?.clone().json()) as Record<string, unknown> };
}
