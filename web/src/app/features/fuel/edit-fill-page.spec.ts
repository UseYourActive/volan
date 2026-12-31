import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { car, fill, json, nothing, server, settled, surroundings } from '../../../testing/server';
import { SignIn } from '../../core/sign-in/sign-in';
import { Language } from '../../core/texts/language';
import EditFillPage from './edit-fill-page';

const ONE = `/garage/v1/cars/${car().carId}/fills/${fill().fillId}`;
const FILLS = ['/cars', car().carId, 'fuel'];

describe('EditFillPage', () => {
  const show = async ({ language = 'en', answered = true } = {}) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    vi.spyOn(TestBed.inject(SignIn), 'drafts').mockReturnValue('draft:ben:');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const fixture = TestBed.createComponent(EditFillPage);
    fixture.componentRef.setInput('carId', car().carId);
    fixture.componentRef.setInput('fillId', fill().fillId);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const inputs = () => [...page.querySelectorAll('input')];
    const values = () => [
      page.querySelector('mat-select')?.textContent.trim(),
      ...inputs().map((field) => (field.type === 'checkbox' ? field.checked : field.value)),
    ];
    const type = (at: number, text: string) => {
      const field = inputs()[at];
      if (!field) throw new Error('the field is missing');
      field.value = text;
      field.dispatchEvent(new Event('input'));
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

  it('finds the fill also on a later page, sends all of it and goes back to the fills', async () => {
    const known = fill({ fuel: 'CNG', amountMilli: 45125, full: false, missedBefore: true });
    const asked = server(
      json(car()),
      json({ fills: [fill({ fillId: 'other' })], nextAfter: '2026-12-28_84650_7' }),
      json({ fills: [known] }),
      json(known),
    );
    const { navigate, values, type, save } = await show();
    expect(new URL(asked[2]?.url ?? '').searchParams.get('after')).toBe('2026-12-28_84650_7');
    expect(values()).toEqual(['CNG', '84650', '45.125', '62.40', '2026-12-28', false, true]);
    type(2, '60');
    await save();
    expect(asked[3]?.method).toBe('PUT');
    expect(new URL(asked[3]?.url ?? '').pathname).toBe(ONE);
    expect(await asked[3]?.json()).toEqual({
      filledOn: '2026-12-28',
      odometerKm: 84650,
      fuel: 'CNG',
      amountMilli: 45125,
      totalCents: 6000,
      full: false,
      missedBefore: true,
    });
    expect(navigate).toHaveBeenCalledWith(FILLS, { replaceUrl: true, info: { fill: 'changed' } });
  });

  it('writes the numbers as the language does, and reads them again', async () => {
    const asked = server(json(car()), json({ fills: [fill({ totalCents: 125050 })] }), json(fill()));
    const { values, save } = await show({ language: 'bg' });
    expect(values().slice(2, 4)).toEqual(['45,50', '1250,50']);
    await save();
    expect(await asked[2]?.json()).toMatchObject({ amountMilli: 45500, totalCents: 125050 });
  });

  it('keeps no draft', async () => {
    server(json(car()), json({ fills: [fill()] }), json({ code: 'NOT_SIGNED_IN' }, 401));
    const { type, save } = await show();
    type(0, '85000');
    await save();
    expect(sessionStorage).toHaveLength(0);
  });

  it('kilometres that do not fit are explained at the field, and what was typed stays', async () => {
    server(json(car()), json({ fills: [fill()] }), json({ code: 'ODOMETER_DOES_NOT_FIT' }, 422));
    const { page, navigate, values, type, save } = await show();
    type(0, '8465');
    await save();
    expect(page.querySelector('mat-error')?.textContent).toContain('This does not fit your other fills');
    expect(values()[1]).toBe('8465');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('deletes only after a yes to a question that names the fill', async () => {
    const asked = server(json(car()), json({ fills: [fill()] }), nothing());
    const { navigate, press, says } = await show();
    const question = says(true);
    await press('Delete the fill');
    expect(question.mock.calls[0]?.[1]?.data).toEqual({
      title: 'Delete this fill?',
      text: '28 December 2026, 84,650 km. It is deleted for good and cannot be brought back. The consumption of later fills can change.',
      yes: 'Delete the fill',
      no: 'Keep it',
    });
    expect(asked[2]?.method).toBe('DELETE');
    expect(new URL(asked[2]?.url ?? '').pathname).toBe(ONE);
    expect(navigate).toHaveBeenCalledWith(FILLS, { replaceUrl: true, info: { fill: 'deleted' } });
  });

  it.each([false, undefined])('without a yes nothing is deleted: %s', async (answer) => {
    const asked = server(json(car()), json({ fills: [fill()] }));
    const { press, says } = await show();
    says(answer);
    await press('Delete the fill');
    expect(asked).toHaveLength(2);
  });

  it('a refusal is shown, and the button works again', async () => {
    server(json(car()), json({ fills: [fill()] }), json({ code: 'FILL_NOT_FOUND' }, 404));
    const { page, button, press, says } = await show();
    says(true);
    await press('Delete the fill');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('This fill does not exist.');
    expect(button('Delete the fill')?.getAttribute('aria-disabled')).not.toBe('true');
  });

  it('a fill that is not there does not exist, and trying again is not offered', async () => {
    server(json(car()), json({ fills: [] }));
    const { page } = await show();
    expect(page.textContent).toContain('This fill does not exist.');
    expect(page.querySelector('button')).toBeNull();
  });

  it('says that it is coming, and any other failure can be repeated', async () => {
    let reply = (_answer: Response): void => undefined;
    server(json(car()), new Promise<Response>((done) => (reply = done)), json(car()), json({ fills: [fill()] }));
    const { fixture, page, values, press } = await show({ answered: false });
    expect(page.textContent).toContain('Loading the fill');
    reply(json({ code: 'SYSTEM_UNAVAILABLE' }, 503));
    await settled(fixture);
    expect(page.textContent).toContain('not available right now');
    await press('Try again');
    expect(values()[1]).toBe('84650');
  });
});
