import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { besides } from '../../../testing/paper-pages';
import { car, json, nothing, paper, server as answers, settled, surroundings } from '../../../testing/server';
import type { Paper } from '../../core/api/api';
import { SignIn } from '../../core/sign-in/sign-in';
import { Language } from '../../core/texts/language';
import EditPaperPage from './edit-paper-page';

const OTHER = '6f0d6c1e-1111-4222-8333-444455556666';
const list = (...papers: Paper[]) => json({ papers });
const ONE = `/garage/v1/cars/${car().carId}/papers/${paper().paperId}`;

/** These answer what is read and saved, and not what the form asks by itself. */
const server = (...all: Parameters<typeof answers>) => besides(answers(...all));

describe('EditPaperPage', () => {
  const show = async ({ carId = car().carId, language = 'en', answered = true } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    vi.spyOn(TestBed.inject(SignIn), 'drafts').mockReturnValue('draft:ben:');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const fixture = TestBed.createComponent(EditPaperPage);
    fixture.componentRef.setInput('carId', carId);
    fixture.componentRef.setInput('paperId', paper().paperId);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    if (answered) page.querySelector<HTMLElement>('details:not([open]) summary')?.click(); // jsdom opens it as a browser does
    if (answered) await settled(fixture);
    const NAMES = ['validFrom', 'validUntil', 'price', 'note'];
    const field = (name = '') => page.querySelector<HTMLInputElement>(`[name=${name}]`);
    const values = () => NAMES.map((name) => field(name)?.value);
    const type = async (at: number, text: string) => {
      const found = field(NAMES[at]);
      if (!found) throw new Error('the field is missing');
      found.value = text;
      found.dispatchEvent(new Event('input', { bubbles: true }));
      await settled(fixture);
    };
    const save = async () => {
      page.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settled(fixture);
    };
    const button = (name: string) => [...page.querySelectorAll('button')].find((b) => b.textContent.trim() === name);
    const press = async (name: string) => {
      button(name)?.click();
      await settled(fixture);
    };
    /** What the person answers to the question. Escape closes it without an answer. */
    const says = (sure: boolean | undefined) =>
      vi.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({ afterClosed: () => of(sure) } as never);
    return { fixture, page, navigate, values, type, save, button, press, says };
  };
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('shows the paper, sends all of it and goes back to the car', async () => {
    const known = paper({ priceCents: 25000, note: 'Paid in two parts' });
    const asked = server(list(paper({ paperId: OTHER, kind: 'TAX' }), known), json(known));
    const { page, navigate, values, type, save } = await show();
    expect(page.querySelector('h1')?.textContent).toBe('Change the insurance');
    expect(values()).toEqual(['2026-04-01', '2027-03-31', '250.00', 'Paid in two parts']);
    await type(2, '');
    await save();
    expect(asked[1]?.method).toBe('PUT');
    expect(new URL(asked[1]?.url ?? '').pathname).toBe(ONE);
    expect(await asked[1]?.json()).toEqual({
      kind: 'INSURANCE',
      validFrom: '2026-04-01',
      validUntil: '2027-03-31',
      note: 'Paid in two parts',
    });
    expect(navigate).toHaveBeenCalledWith(['/cars', car().carId], { replaceUrl: true, info: { saved: true } });
  });

  it('keeps the details that the form does not show', async () => {
    const tax = { year: 2026, payments: [{ dueOn: '2026-10-31', paid: false }] };
    const known = paper({ kind: 'TAX', tax });
    const asked = server(list(known), json(known));
    const { page, save } = await show();
    expect(page.querySelector('h1')?.textContent).toBe('Change the tax');
    await save();
    expect(await asked[1]?.json()).toMatchObject({ kind: 'TAX', tax });
  });

  it('a last day that was typed does not move, and no draft is kept', async () => {
    server(list(paper({ validUntil: '2026-09-30' })), json({ code: 'NOT_SIGNED_IN' }, 401));
    const { values, type, save } = await show();
    await type(0, '2026-05-01');
    expect(values().slice(0, 2)).toEqual(['2026-05-01', '2026-09-30']);
    await save();
    expect(sessionStorage).toHaveLength(0);
  });

  it('writes the price as the language does', async () => {
    server(list(paper({ priceCents: 125050 })));
    const { values } = await show({ language: 'bg' });
    expect(values()[2]).toBe('1250,50');
  });

  it('deletes only after a yes to a question that names the paper', async () => {
    const asked = server(list(paper()), nothing());
    const { navigate, press, says } = await show();
    const question = says(true);
    await press('Delete the paper');
    expect(question.mock.calls[0]?.[1]?.data).toEqual({
      title: 'Delete this paper?',
      text: 'Insurance, 1 April 2026 to 31 March 2027. It is deleted for good and cannot be brought back.',
      yes: 'Delete the paper',
      no: 'Keep it',
    });
    expect(asked[1]?.method).toBe('DELETE');
    expect(new URL(asked[1]?.url ?? '').pathname).toBe(ONE);
    expect(navigate).toHaveBeenCalledWith(['/cars', car().carId], {
      replaceUrl: true,
      info: { paper: 'paperDeleted' },
    });
  });

  it('asks in Bulgarian with one full stop after the year', async () => {
    server(list(paper()));
    const { press, says } = await show({ language: 'bg' });
    const question = says(false);
    await press('Изтрий документа');
    expect(question.mock.calls[0]?.[1]?.data).toMatchObject({
      text: 'Застраховка, от 1 април 2026 г. до 31 март 2027 г. Изтрива се завинаги и не може да се върне.',
    });
  });

  it.each([false, undefined])('without a yes nothing is sent: %s', async (answer) => {
    const asked = server(list(paper()));
    const { press, says, navigate } = await show();
    says(answer);
    await press('Delete the paper');
    expect(asked).toHaveLength(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('a refusal is shown, keeps what was typed and can be repeated', async () => {
    server(list(paper()), json({ code: 'CAR_ARCHIVED' }, 409), json({ code: 'PAPER_NOT_FOUND' }, 404));
    const { page, values, type, save, press, says, button } = await show();
    await type(3, 'Paid at once');
    await save();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('This car is archived.');
    says(true);
    await press('Delete the paper');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('This paper does not exist.');
    expect(values()[3]).toBe('Paid at once');
    expect(button('Delete the paper')?.getAttribute('aria-disabled')).not.toBe('true');
  });

  it('while it works both buttons are off', async () => {
    let reply = (_answer: Response): void => undefined;
    const asked = server(list(paper()), new Promise<Response>((done) => (reply = done)));
    const { fixture, press, save, says, button } = await show();
    says(true);
    await press('Delete the paper');
    await save();
    await press('Delete the paper');
    expect(asked).toHaveLength(2);
    for (const name of ['Save the changes', 'Delete the paper'])
      expect(button(name)?.getAttribute('aria-disabled')).toBe('true');
    reply(nothing());
    await settled(fixture);
  });

  it('says that the paper is coming, and that it does not exist only when it is on no page', async () => {
    let reply = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (reply = done)));
    const { fixture, page } = await show({ answered: false });
    expect(page.textContent).toContain('Loading the paper');
    expect(page.textContent).not.toContain('does not exist');
    reply(list(paper({ paperId: OTHER })));
    await settled(fixture);
    expect(page.textContent).toContain('This paper does not exist.');
    expect(page.querySelector('form, button')).toBeNull();
  });

  it('an address that is no number of a car says so without a question', async () => {
    const asked = server();
    const { page } = await show({ carId: 'my-car' });
    expect(asked).toHaveLength(0);
    expect(page.textContent).toContain('This car does not exist.');
  });

  it('any other failure can be repeated', async () => {
    server(json({ code: 'SYSTEM_UNAVAILABLE' }, 503), list(paper()));
    const { page, press, values } = await show();
    expect(page.textContent).toContain('not available right now');
    await press('Try again');
    expect(values()[0]).toBe('2026-04-01');
  });
});
