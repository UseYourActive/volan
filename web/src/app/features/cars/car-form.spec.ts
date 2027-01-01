import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { car, json, lists, settled, surroundings } from '../../../testing/server';
import { ApiProblem, type Car, type CarDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { CarForm } from './car-form';

const NEXT_YEAR = new Date().getUTCFullYear() + 1;
/** Without the star of a field that is needed. */
const nameOf = (label: Element) => label.textContent.replaceAll('*', '').trim();
/** Answers the lists. `instead` may answer otherwise, and the questions are kept. */
const answerLists = (instead: (path: string) => Response | Promise<Response> | undefined = () => undefined) => {
  const asked: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((request: Request) => {
      const path = new URL(request.url).pathname.replace('/garage/v1/', '');
      asked.push(path);
      return Promise.resolve(instead(path) ?? lists(request));
    }),
  );
  return asked;
};
const DOWN = () => json({ code: 'SYSTEM_UNAVAILABLE' }, 503);
const LABELS = ['Name', 'Number plate', 'Make', 'Model', 'Year'] as const;

/** Until everything is drawn, also while a list has not come yet: `settled` with the page would wait for it. */
const drawn = () => settled({ whenStable: () => Promise.resolve() });

describe('CarForm', () => {
  beforeEach(() => void answerLists());
  afterEach(() => vi.unstubAllGlobals());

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
    await drawn();
    const fuel = () => TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness);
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
      await drawn();
    };
    /** What can be chosen in the open list. */
    const offered = async (label: 'Make' | 'Model', text?: string) => {
      field(label).focus();
      if (text !== undefined) type(label, text);
      await drawn();
      return [...document.querySelectorAll<HTMLElement>('mat-option')];
    };
    const namesOf = async (label: 'Make' | 'Model', text?: string) =>
      (await offered(label, text)).map((option) => option.textContent.trim());
    const choose = async (label: 'Make' | 'Model', text: string, name = text) => {
      (await offered(label, text)).find((option) => option.textContent.trim() === name)?.click();
      await drawn();
    };
    const leave = async (label: 'Make' | 'Model') => {
      field('Year').focus();
      document.body.click(); // a press beside an open list closes it
      await drawn();
      expect(document.activeElement).not.toBe(field(label));
    };
    /** What a screen reader reads with the field: its hint, or what is wrong. */
    const said = (label: 'Make' | 'Model') =>
      (field(label).getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent.trim())
        .join(' ');
    const link = (name: string) => [...page.querySelectorAll('a')].find((a) => a.textContent.trim() === name);
    const again = async () => {
      [...page.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Try again')?.click();
      await drawn();
    };
    const choices = { namesOf, choose, leave, said, link, again };
    return {
      fixture,
      page,
      sent,
      fuel,
      field,
      type,
      press,
      ...choices,
      typed: () => LABELS.map((l) => field(l).value),
    };
  };
  const full = car({
    makeKey: 'toyota',
    make: 'Toyota',
    modelKey: 'corolla',
    model: 'Corolla',
    year: 2015,
    fuel: 'LPG',
  });

  it('is filled with what is known, and sends all of it again', async () => {
    const { sent, fuel, typed, press } = await show(full);
    expect(typed()).toEqual(['Family car', 'TEST 001', 'Toyota', 'Corolla', '2015']);
    expect(await (await fuel()).getValueText()).toBe('LPG');
    await press();
    expect(sent).toEqual([
      { name: 'Family car', plate: 'TEST 001', makeKey: 'toyota', modelKey: 'corolla', year: 2015, fuel: 'LPG' },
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
    await (await fuel()).open();
    expect(await Promise.all((await (await fuel()).getOptions()).map((o) => o.getText()))).toEqual([
      'Not given',
      'Petrol',
      'Diesel',
      'LPG',
      'CNG',
      'Electric',
    ]);
    await (await fuel()).clickOptions({ text: 'Not given' });
    expect(await (await fuel()).isEmpty()).toBe(true);
    await press();
    expect(sent).toEqual([{ name: 'Family car' }]);
  });

  it.each([
    ['Make', 'Toyotta', 'Choose from the list, or leave the field empty.'],
    ['Model', 'Corola 2', 'Choose from the list, or leave the field empty.'],
    ['Year', '1899', `Write a year from 1900 to ${NEXT_YEAR}.`],
    ['Year', String(NEXT_YEAR + 1), `Write a year from 1900 to ${NEXT_YEAR}.`],
    ['Year', '15', `Write a year from 1900 to ${NEXT_YEAR}.`],
    ['Year', 'old', `Write a year from 1900 to ${NEXT_YEAR}.`],
  ] as const)('sends nothing while a value is wrong, and goes to it: %s %s', async (label, text, message) => {
    const { page, sent, field, type, press } = await show(car({ makeKey: 'toyota', make: 'Toyota' }));
    type(label, text);
    await press();
    expect(sent).toEqual([]);
    expect(page.textContent).toContain(message);
    expect(document.activeElement).toBe(field(label));
  });

  it('goes to the first of several wrong values', async () => {
    const { field, type, press } = await show(car());
    type('Year', '1');
    type('Make', 'Toyotta');
    await press();
    expect(document.activeElement).toBe(field('Make'));
  });

  it.each([1900, NEXT_YEAR])('accepts the year %s', async (year) => {
    const { sent, type, press } = await show(car({ plate: undefined }));
    type('Year', String(year));
    await press();
    expect(sent).toEqual([{ name: 'Family car', year }]);
  });

  it('keeps everything typed when the page shows a refusal', async () => {
    const { fixture, page, fuel, type, typed } = await show();
    const texts = ['Old van', 'TEST 002', 'Toyota', 'Corolla', '2015'];
    LABELS.forEach((label, i) => type(label, texts[i] ?? ''));
    await (await fuel()).clickOptions({ text: 'Diesel' });
    fixture.componentRef.setInput('problem', new ApiProblem('INVALID_REQUEST', 'complaint-4711'));
    await drawn();
    expect(page.textContent).toContain('Something in the form is not right.');
    expect(typed()).toEqual(texts);
    expect(await (await fuel()).getValueText()).toBe('Diesel');
  });

  it.each([
    ['ау', ['Audi']],
    ['au', ['Audi', 'Renault']],
    ['AU', ['Audi', 'Renault']],
    ['skoda', ['Škoda']],
  ])('offers the makes that fit %s', async (text, names) => {
    const { namesOf } = await show();
    expect(await namesOf('Make', text)).toEqual(names);
  });

  it('sends the keys of a chosen make and model', async () => {
    const { sent, choose, press, typed } = await show(car());
    await choose('Make', 'ау', 'Audi');
    await choose('Model', 'a', 'A3');
    expect(typed().slice(2, 4)).toEqual(['Audi', 'A3']);
    await press();
    expect(sent).toEqual([{ name: 'Family car', plate: 'TEST 001', makeKey: 'audi', modelKey: 'a3' }]);
  });

  it.each([
    ['en', 'Make (optional)', 'Choose from the list, or leave the field empty.'],
    ['bg', 'Марка (по желание)', 'Изберете от списъка или оставете полето празно.'],
  ])('explains a text that is no entry, moves there and sends nothing: %s', async (language, name, why) => {
    const { page, sent, press } = await show(car(), language);
    const label = [...page.querySelectorAll('label')].find((l) => nameOf(l) === name);
    const make = page.querySelector<HTMLInputElement>(`#${label?.htmlFor}`);
    if (!make) throw new Error('the field is missing');
    make.value = 'Toyotta';
    make.dispatchEvent(new Event('input'));
    await drawn();
    expect(page.textContent).not.toContain(why);
    await press();
    expect(page.textContent).toContain(why);
    expect(make.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(make);
    expect(sent).toEqual([]);
  });

  it('a text that is exactly one entry is chosen when the field is left or the form is sent', async () => {
    const { sent, type, leave, field, press, namesOf } = await show(car({ plate: undefined }));
    await namesOf('Make', 'skoda');
    await leave('Make');
    expect(field('Make').value).toBe('Škoda');
    type('Model', 'октавия');
    await press();
    expect(sent).toEqual([{ name: 'Family car', makeKey: 'skoda', modelKey: 'octavia' }]);
  });

  it('the model is off without a make, and says why', async () => {
    const { field, said, choose, namesOf } = await show();
    expect(field('Model').getAttribute('aria-disabled')).toBe('true');
    expect(field('Model').readOnly).toBe(true);
    expect(said('Model')).toBe('Choose the make first');
    expect(await namesOf('Model')).toEqual([]);
    await choose('Make', 'Audi');
    expect(field('Model').getAttribute('aria-disabled')).toBeNull();
    expect(said('Model')).toBe('Such as Corolla');
    expect(await namesOf('Model')).toEqual(['A3', 'A4']);
  });

  it('another make empties the model, the same one again does not', async () => {
    const { sent, type, choose, leave, field, namesOf, press } = await show(full);
    await choose('Make', 'toy', 'Toyota');
    expect(field('Model').value).toBe('Corolla');
    type('Make', 'Toyo');
    type('Make', 'toyota');
    await leave('Make');
    expect(field('Model').value).toBe('Corolla');
    await choose('Make', 'Audi');
    expect(field('Model').value).toBe('');
    expect(await namesOf('Model')).toEqual(['A3', 'A4']);
    await press();
    expect(sent[0]).toMatchObject({ makeKey: 'audi' });
    expect(sent[0]).not.toHaveProperty('modelKey');
    expect(sent[0]).not.toHaveProperty('model');
  });

  it('a late answer for the first make changes nothing', async () => {
    let late = (_answer: Response): void => undefined;
    const asked = answerLists((path) =>
      path === 'makes/audi/models' ? new Promise<Response>((done) => (late = done)) : undefined,
    );
    const { choose, namesOf } = await show();
    await choose('Make', 'Audi');
    await choose('Make', 'Škoda');
    expect(asked).toEqual(['makes', 'makes/audi/models', 'makes/skoda/models']);
    late(json({ models: [{ key: 'a3', name: 'A3', searchNames: [] }] }));
    await drawn();
    expect(await namesOf('Model')).toEqual(['Octavia']);
  });

  it('a chosen make can be removed again, and the model goes with it', async () => {
    const { sent, type, leave, field, press } = await show(full);
    type('Model', '');
    await press();
    type('Make', '');
    await leave('Make');
    expect(field('Model').getAttribute('aria-disabled')).toBe('true');
    await press();
    const rest = { name: 'Family car', plate: 'TEST 001', year: 2015, fuel: 'LPG' };
    expect(sent).toEqual([{ ...rest, makeKey: 'toyota' }, rest]);
  });

  it('removing only the make removes the model too', async () => {
    const { sent, type, press } = await show(full);
    type('Make', '');
    await press();
    expect(sent).toEqual([{ name: 'Family car', plate: 'TEST 001', year: 2015, fuel: 'LPG' }]);
  });

  it('an old make and model stay with a hint, and are sent unchanged', async () => {
    const { sent, type, typed, said, press } = await show(car({ make: 'Toyotta', model: 'Corola' }));
    expect(typed().slice(2, 4)).toEqual(['Toyotta', 'Corola']);
    expect(said('Make')).toBe('This is not in the list. It may stay as it is.');
    expect(said('Model')).toBe('This is not in the list. It may stay as it is.');
    type('Number plate', 'TEST 002');
    await press();
    expect(sent).toEqual([{ name: 'Family car', plate: 'TEST 002', make: 'Toyotta', model: 'Corola' }]);
  });

  it('an old model can be emptied alone, and goes when a make is chosen', async () => {
    const { sent, type, choose, field, press } = await show(
      car({ plate: undefined, make: 'Toyotta', model: 'Corola' }),
    );
    type('Model', '');
    await press();
    type('Model', 'Corola');
    await choose('Make', 'Toyota');
    expect(field('Model').value).toBe('');
    await press();
    expect(sent).toEqual([
      { name: 'Family car', make: 'Toyotta' },
      { name: 'Family car', makeKey: 'toyota' },
    ]);
  });

  it('without the list a car with only a name can be sent, and "Try again" loads the list', async () => {
    let down = true;
    answerLists(() => (down ? DOWN() : undefined));
    const { page, sent, type, said, press, again, namesOf } = await show();
    expect(said('Make')).toBe('The list could not be loaded. The rest can be filled in and saved.');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('The service is not available right now.');
    type('Name', 'Trailer');
    await press();
    expect(sent).toEqual([{ name: 'Trailer' }]);
    down = false;
    await again();
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(await namesOf('Make', 'sk')).toEqual(['Škoda']);
  });

  it('without the lists a known car keeps its make and model, also when they are typed again', async () => {
    answerLists(DOWN);
    const { sent, type, press } = await show(full);
    await press();
    type('Model', 'Coro');
    type('Model', 'Corolla');
    await press();
    type('Make', 'Toyot');
    type('Make', 'Toyota');
    await press();
    expect(sent).toHaveLength(3);
    for (const one of sent) expect(one).toMatchObject({ makeKey: 'toyota', modelKey: 'corolla' });
  });

  it('only the models fail, and "Try again" loads them', async () => {
    let down = true;
    answerLists((path) => (down && path !== 'makes' ? DOWN() : undefined));
    const { said, again, choose, namesOf } = await show();
    await choose('Make', 'Audi');
    expect(said('Model')).toContain('The list could not be loaded.');
    down = false;
    await again();
    expect(await namesOf('Model')).toEqual(['A3', 'A4']);
  });

  it('a make typed while the list was still coming is chosen when it is there', async () => {
    let come = (_answer: Response): void => undefined;
    const list = lists(new Request('http://localhost/garage/v1/makes')) as Response;
    answerLists((path) => (path === 'makes' ? new Promise<Response>((done) => (come = done)) : undefined));
    const { sent, type, said, field, leave, press } = await show(car({ plate: undefined }));
    type('Make', 'audi');
    await press();
    expect(sent).toEqual([]);
    expect(said('Make')).toBe('The list is loading.');
    await leave('Make');
    come(list);
    await drawn();
    expect(field('Make').value).toBe('Audi');
    await press();
    expect(sent).toEqual([{ name: 'Family car', makeKey: 'audi' }]);
  });

  it('leads to the report of a missing model with the make and the typed text, and nothing else', async () => {
    const { page, type, link, choose } = await show(car({ name: 'Secret name', plate: 'TEST 007', year: 1987 }));
    const name = 'The model is missing? Report it';
    expect(link(name)).toBeUndefined();
    await choose('Make', 'Audi');
    type('Model', 'A9 & more');
    await drawn();
    const address = new URL(link(name)?.href ?? '');
    expect(address.origin + address.pathname).toBe('https://github.com/UseYourActive/volan/issues/new');
    const text = 'A model of Audi is missing in the list: "A9 & more"';
    expect(Object.fromEntries(address.searchParams)).toEqual({ template: 'idea.yml', title: text, idea: text });
    expect(decodeURIComponent(address.href)).not.toMatch(/Secret|TEST|1987/);
    expect(link(name)?.target).toBe('_blank');
    expect(page.textContent).toContain('The report is public and needs an account at GitHub.');
  });

  it('offers to report a make only when nothing is found', async () => {
    const { page, namesOf, link } = await show(car());
    const name = 'The make is missing? Report it';
    await namesOf('Make', 'Audi');
    expect(link(name)).toBeUndefined();
    await namesOf('Make', 'Toyotta');
    expect(page.textContent).toContain('Nothing in the list fits.');
    expect(new URL(link(name)?.href ?? '').searchParams.get('idea')).toBe('The make "Toyotta" is missing in the list');
  });
});
