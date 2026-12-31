import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { car, settled, surroundings } from '../../../testing/server';
import { ApiProblem, type Car, type CarDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { CarForm } from './car-form';

const NEXT_YEAR = new Date().getUTCFullYear() + 1;
/** Without the star of a field that is needed. */
const nameOf = (label: Element) => label.textContent.replaceAll('*', '').trim();
const LABELS = ['Name', 'Number plate', 'Make', 'Model', 'Year'] as const;

describe('CarForm', () => {
  const show = async (known?: Car, language = 'en') => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(CarForm);
    fixture.componentRef.setInput('button', 'Save');
    fixture.componentRef.setInput('car', known);
    const sent: CarDetails[] = [];
    fixture.componentInstance.send.subscribe((details) => sent.push(details));
    fixture.autoDetectChanges();
    const page = fixture.nativeElement as HTMLElement;
    document.body.append(page); // only what is in the page can have the focus
    const fuel = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness);
    const field = (label: (typeof LABELS)[number]): HTMLInputElement => {
      const its = [...page.querySelectorAll('label')].find((l) => nameOf(l).replace(' (optional)', '') === label);
      return page.querySelector(`#${its?.htmlFor}`) as HTMLInputElement;
    };
    const type = (label: (typeof LABELS)[number], text: string) => {
      field(label).value = text;
      field(label).dispatchEvent(new Event('input'));
    };
    const press = async () => {
      page.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settled(fixture);
    };
    return { fixture, page, sent, fuel, field, type, press, typed: () => LABELS.map((l) => field(l).value) };
  };
  const full = car({ make: 'Toyota', model: 'Corolla', year: 2015, fuel: 'LPG' });

  it('is filled with what is known, and sends all of it again', async () => {
    const { sent, fuel, typed, press } = await show(full);
    expect(typed()).toEqual(['Family car', 'TEST 001', 'Toyota', 'Corolla', '2015']);
    expect(await fuel.getValueText()).toBe('LPG');
    await press();
    expect(sent).toEqual([
      { name: 'Family car', plate: 'TEST 001', make: 'Toyota', model: 'Corolla', year: 2015, fuel: 'LPG' },
    ]);
  });

  it.each([
    [
      'en',
      ['Name', ...['Number plate', 'Make', 'Model', 'Year', 'Fuel'].map((name) => `${name} (optional)`)],
      'Such as CB 1234 AB',
    ],
    [
      'bg',
      ['Име', ...['Регистрационен номер', 'Марка', 'Модел', 'Година', 'Гориво'].map((name) => `${name} (по желание)`)],
      'Например \u0421\u0412 1234 \u0410\u0412', // the letters are Bulgarian ones
    ],
  ])('says in the name of a field that it may stay empty, and shows a plate: %s', async (language, names, plate) => {
    const { page } = await show(undefined, language);
    expect([...page.querySelectorAll('mat-label')].map(nameOf)).toEqual(names);
    expect([...page.querySelectorAll('mat-hint')].map((hint) => hint.textContent)).toContain(plate);
  });

  it('leaves out what was emptied, also the fuel', async () => {
    const { sent, fuel, type, press } = await show(full);
    for (const label of ['Number plate', 'Make', 'Model', 'Year'] as const) type(label, ' ');
    await fuel.open();
    expect(await Promise.all((await fuel.getOptions()).map((o) => o.getText()))).toEqual([
      'Not given',
      'Petrol',
      'Diesel',
      'LPG',
      'CNG',
      'Electric',
    ]);
    await fuel.clickOptions({ text: 'Not given' });
    expect(await fuel.isEmpty()).toBe(true);
    await press();
    expect(sent).toEqual([{ name: 'Family car' }]);
  });

  it.each([
    ['Make', 'm'.repeat(41), 'Write at most 40 characters.'],
    ['Model', 'm'.repeat(41), 'Write at most 40 characters.'],
    ['Year', '1899', `Write a year from 1900 to ${NEXT_YEAR}.`],
    ['Year', String(NEXT_YEAR + 1), `Write a year from 1900 to ${NEXT_YEAR}.`],
    ['Year', '15', `Write a year from 1900 to ${NEXT_YEAR}.`],
    ['Year', 'old', `Write a year from 1900 to ${NEXT_YEAR}.`],
  ] as const)('sends nothing while a value is wrong, and goes to it: %s %s', async (label, text, message) => {
    const { page, sent, field, type, press } = await show(car());
    type(label, text);
    await press();
    expect(sent).toEqual([]);
    expect(page.textContent).toContain(message);
    expect(document.activeElement).toBe(field(label));
  });

  it('goes to the first of several wrong values', async () => {
    const { field, type, press } = await show(car());
    type('Year', '1');
    type('Make', 'm'.repeat(41));
    await press();
    expect(document.activeElement).toBe(field('Make'));
  });

  it.each([1900, NEXT_YEAR])('accepts the year %s', async (year) => {
    const { sent, type, press } = await show(car({ plate: undefined }));
    type('Year', String(year));
    type('Make', 'm'.repeat(40));
    await press();
    expect(sent).toEqual([{ name: 'Family car', make: 'm'.repeat(40), year }]);
  });

  it('keeps everything typed when the page shows a refusal', async () => {
    const { fixture, page, fuel, type, typed } = await show();
    const texts = ['Old van', 'TEST 002', 'Toyota', 'Corolla', '2015'];
    LABELS.forEach((label, i) => type(label, texts[i] ?? ''));
    await fuel.clickOptions({ text: 'Diesel' });
    fixture.componentRef.setInput('problem', new ApiProblem('INVALID_REQUEST', 'complaint-4711'));
    await settled(fixture);
    expect(page.textContent).toContain('Something in the form is not right.');
    expect(typed()).toEqual(texts);
    expect(await fuel.getValueText()).toBe('Diesel');
  });
});
