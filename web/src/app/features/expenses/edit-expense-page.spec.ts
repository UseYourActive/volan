import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { car, expense, json, nothing, server, settled, surroundings } from '../../../testing/server';
import { SignIn } from '../../core/sign-in/sign-in';
import { Language } from '../../core/texts/language';
import EditExpensePage from './edit-expense-page';

const ONE = `/garage/v1/cars/${car().carId}/expenses/${expense().expenseId}`;
const known = (...expenses: ReturnType<typeof expense>[]) => json({ expenses });

describe('EditExpensePage', () => {
  const show = async ({ language = 'en', choice = '', answered = true } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    vi.spyOn(TestBed.inject(SignIn), 'drafts').mockReturnValue('draft:ben:');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const fixture = TestBed.createComponent(EditExpensePage);
    fixture.componentRef.setInput('carId', car().carId);
    fixture.componentRef.setInput('expenseId', expense().expenseId);
    fixture.componentRef.setInput('show', choice);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const field = (name: string) => page.querySelector<HTMLInputElement>(`[formControlName=${name}]`)!;
    const values = () => [
      field('kind').textContent.trim(),
      ...['title', 'workshop', 'kilometres', 'price', 'day', 'note'].map((name) => field(name).value),
    ];
    const type = (name: string, text: string) => {
      field(name).value = text;
      field(name).dispatchEvent(new Event('input'));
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
    const backTo = (done: string, queryParams: object) =>
      expect(navigate).toHaveBeenCalledWith(['/cars', car().carId, 'expenses'], {
        queryParams,
        replaceUrl: true,
        info: { expense: done },
      });
    return { fixture, page, navigate, values, type, save, button, press, says, backTo };
  };
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('finds the expense also on a later page, sends all of it and goes back to the list', async () => {
    const asked = server(
      json(car()),
      json({ expenses: [expense({ expenseId: 'other' })], nextAfter: '2026-12-18_7' }),
      known(expense({ note: 'The brakes are next' })),
      json(expense()),
    );
    const { page, values, type, save, backTo } = await show({ choice: 'history' });
    expect(new URL(asked[2]?.url ?? '').searchParams.get('after')).toBe('2026-12-18_7');
    expect(page.querySelector('a')?.getAttribute('href')).toBe(`/cars/${car().carId}/expenses?show=history`);
    expect(values()).toEqual([
      ...['Maintenance', 'Oil and filters', 'Example Garage', '83250', '180.00', '2026-12-18', 'The brakes are next'],
    ]);
    type('price', '60');
    type('kilometres', '');
    await save();
    expect(asked[3]?.method).toBe('PUT');
    expect(new URL(asked[3]?.url ?? '').pathname).toBe(ONE);
    expect(await asked[3]?.json()).toEqual({
      kind: 'MAINTENANCE',
      spentOn: '2026-12-18',
      totalCents: 6000,
      title: 'Oil and filters',
      workshop: 'Example Garage',
      note: 'The brakes are next',
    });
    backTo('changed', { show: 'history' });
  });

  it('what does not belong to the service history leads to the list of all', async () => {
    server(json(car()), known(expense({ kind: 'WASH' })), json(expense()));
    const { save, backTo } = await show({ choice: 'history' });
    await save();
    backTo('changed', {});
  });

  it('writes the price as the language does, and reads it again', async () => {
    const asked = server(json(car()), known(expense({ totalCents: 125050 })), json(expense()));
    const { values, save } = await show({ language: 'bg' });
    expect(values()[4]).toBe('1250,50');
    await save();
    expect(await asked[2]?.json()).toMatchObject({ totalCents: 125050 });
  });

  it('keeps no draft, and what was typed stays after a refusal', async () => {
    server(json(car()), known(expense()), json({ code: 'NOT_SIGNED_IN' }, 401));
    const { page, navigate, values, type, save } = await show();
    type('title', 'Something else');
    await save();
    expect(sessionStorage).toHaveLength(0);
    expect(page.querySelector('[role=alert]')).not.toBeNull();
    expect(values()[1]).toBe('Something else');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('deletes only after a yes to a question that names the expense', async () => {
    const asked = server(json(car()), known(expense()), nothing());
    const { press, says, backTo } = await show({ choice: 'history' });
    const question = says(true);
    await press('Delete the expense');
    expect(question.mock.calls[0]?.[1]?.data).toEqual({
      title: 'Delete this expense?',
      text: 'Oil and filters, 18 December 2026, €180.00. It is deleted for good and cannot be brought back.',
      yes: 'Delete the expense',
      no: 'Keep it',
    });
    expect(asked[2]?.method).toBe('DELETE');
    expect(new URL(asked[2]?.url ?? '').pathname).toBe(ONE);
    backTo('deleted', { show: 'history' });
  });

  it.each([false, undefined])('without a yes nothing is deleted: %s', async (answer) => {
    const asked = server(json(car()), known(expense()));
    const { press, says } = await show();
    says(answer);
    await press('Delete the expense');
    expect(asked).toHaveLength(2);
  });

  it.each([
    ['en', 'Delete the expense', 'This expense does not exist.'],
    ['bg', 'Изтрий разхода', 'Няма такъв разход.'],
  ])('a refusal is shown, and the button works again: %s', async (language, name, text) => {
    server(json(car()), known(expense()), json({ code: 'EXPENSE_NOT_FOUND' }, 404));
    const { page, button, press, says } = await show({ language });
    says(true);
    await press(name);
    expect(page.querySelector('[role=alert]')?.textContent).toContain(text);
    expect(button(name)?.getAttribute('aria-disabled')).not.toBe('true');
  });

  it('an expense that is not there does not exist, and trying again is not offered', async () => {
    server(json(car()), known());
    const { page } = await show();
    expect(page.textContent).toContain('This expense does not exist.');
    expect(page.querySelector('button')).toBeNull();
  });

  it('says that it is coming, and any other failure can be repeated', async () => {
    let reply = (_answer: Response): void => undefined;
    server(json(car()), new Promise<Response>((done) => (reply = done)), json(car()), known(expense()));
    const { fixture, page, values, press } = await show({ answered: false });
    expect(page.textContent).toContain('Loading the expense');
    reply(json({ code: 'SYSTEM_UNAVAILABLE' }, 503));
    await settled(fixture);
    expect(page.textContent).toContain('not available right now');
    await press('Try again');
    expect(values()[1]).toBe('Oil and filters');
  });
});
