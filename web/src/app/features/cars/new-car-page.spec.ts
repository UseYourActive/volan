import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { car, json, server, settled, surroundings } from '../../../testing/server';
import { SignIn } from '../../core/sign-in/sign-in';
import { Language } from '../../core/texts/language';
import NewCarPage from './new-car-page';

describe('NewCarPage', () => {
  const show = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    vi.spyOn(TestBed.inject(SignIn), 'drafts').mockReturnValue('draft:ben:');
    const fixture = TestBed.createComponent(NewCarPage);
    fixture.autoDetectChanges();
    const page = fixture.nativeElement as HTMLElement;
    document.body.append(page); // only what is in the page can have the focus
    const [name, plate] = page.querySelectorAll('input');
    if (!name || !plate) throw new Error('a field is missing');
    const type = (field: HTMLInputElement, text: string) => {
      field.value = text;
      field.dispatchEvent(new Event('input'));
    };
    const send = async () => {
      page.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settled(fixture);
    };
    return { fixture, page, name, plate, type, send, button: page.querySelector('button') };
  };
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['', '', 'Write a name for the car.', 'name'],
    ['   ', '', 'Write a name for the car.', 'name'],
    ['n'.repeat(61), '', 'Write a shorter name, at most 60 characters.', 'name'],
    ['Family car', 'p'.repeat(13), 'Write at most 12 characters.', 'plate'],
  ] as const)('sends nothing while a value is wrong, and goes to it: %#', async (name, plate, text, wrong) => {
    const asked = server();
    const shown = show();
    shown.type(shown.name, name);
    shown.type(shown.plate, plate);
    await shown.send();
    expect(asked).toHaveLength(0);
    expect(shown.page.textContent).toContain(text);
    expect(document.activeElement).toBe(shown[wrong]);
  });

  it('sends the longest values without the spaces at their ends, and goes to the list', async () => {
    const asked = server(json(car(), 201));
    const { name, plate, type, send } = show();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    type(name, `  ${'n'.repeat(60)} `);
    type(plate, ` ${'p'.repeat(12)} `);
    await send();
    expect(await asked[0]?.json()).toEqual({ name: 'n'.repeat(60), plate: 'p'.repeat(12) });
    expect(navigate).toHaveBeenCalledWith(['/cars'], { replaceUrl: true, info: { added: 'Family car' } });
    expect(TestBed.inject(Router).url).toBe('/cars');
  });

  it('leaves out everything that was not filled in', async () => {
    const asked = server(json(car({ plate: undefined }), 201));
    const { name, type, send } = show();
    type(name, 'Trailer');
    await send();
    expect(await asked[0]?.json()).toEqual({ name: 'Trailer' });
  });

  it('switches the button off while it works', async () => {
    let reply = (_answer: Response): void => undefined;
    const asked = server(new Promise<Response>((done) => (reply = done)));
    const { fixture, name, type, send, button } = show();
    type(name, 'Family car');
    await send();
    await send();
    expect(button?.textContent.trim()).toBe('Adding the car');
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(asked).toHaveLength(1);
    reply(json(car(), 201));
    await settled(fixture);
  });

  it('a second try has the same key, a changed car a new one, and nothing typed is lost', async () => {
    const asked = server(new TypeError('lost'), new TypeError('lost'), json({ code: 'IDEMPOTENCY_KEY_REUSED' }, 409));
    const { page, name, plate, type, send } = show();
    type(name, 'Family car');
    await send();
    expect(page.textContent).toContain('The server does not answer.');
    await send();
    type(plate, 'TEST 001');
    await send();
    const keys = asked.map((r) => r.headers.get('Idempotency-Key'));
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
    expect(page.textContent).toContain('This was already sent with other details.');
    expect([name.value, plate.value]).toEqual(['Family car', 'TEST 001']);
  });

  it('a car typed before the sign-in ran out is there again with its key, and is forgotten when it is saved', async () => {
    const asked = server(json({ code: 'NOT_SIGNED_IN' }, 401), json(car(), 201));
    const before = show();
    const typed = ['Family car', 'TEST 001', 'Toyota', 'Corolla', '2015'];
    for (const [i, field] of before.page.querySelectorAll('input').entries()) {
      before.type(field, typed[i] ?? '');
      field.dispatchEvent(new Event('blur')); // the make is chosen now, and its models come
      await settled(before.fixture);
    }
    await before.send();

    const { page, send } = show();
    expect([...page.querySelectorAll('input')].map((field) => field.value)).toEqual(typed);
    expect(page.textContent).toContain('We kept what you typed. Check it and save.');
    expect(asked).toHaveLength(1);
    expect(await asked[0]?.clone().json()).toMatchObject({ makeKey: 'toyota', modelKey: 'corolla' });
    await send();
    expect(await asked[1]?.clone().json()).toMatchObject({ makeKey: 'toyota', modelKey: 'corolla' });
    const keys = asked.map((r) => r.headers.get('Idempotency-Key'));
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(sessionStorage).toHaveLength(0);
  });

  it.each([
    ['a draft from before the lists', { make: 'Toyotta', model: 'Corolla' }, ''],
    [
      'a draft with a text that is not in the list',
      { make: 'Toyotta', makeKey: '', model: '', modelKey: '' },
      'Toyotta',
    ],
  ])('%s does not break the page', async (_, typed, make) => {
    server(json(car(), 201));
    const values = { name: 'Old van', plate: '', ...typed, year: '', fuel: null };
    sessionStorage.setItem('draft:ben:car', JSON.stringify({ values, key: 'k' }));
    const { fixture, page, name, type, send } = show();
    await settled(fixture);
    expect(page.querySelectorAll('input')[2]?.value).toBe(make);
    expect(name.value).toBe(make && 'Old van');
    type(name, 'Family car');
    await send();
    expect(page.textContent?.includes('Choose from the list, or leave the field empty.')).toBe(!!make);
  });

  it('a model that was kept without its make is not sent', async () => {
    const asked = server(json(car(), 201));
    const values = {
      name: 'Old van',
      plate: '',
      make: '',
      makeKey: '',
      model: 'A3',
      modelKey: 'a3',
      year: '',
      fuel: null,
    };
    sessionStorage.setItem('draft:ben:car', JSON.stringify({ values, key: 'k' }));
    const { send } = show();
    await send();
    expect(await asked[0]?.json()).toEqual({ name: 'Old van' });
  });

  it('discarding a kept car also takes away why it was refused, and leads to the first field', async () => {
    server(json({ code: 'SYSTEM_UNAVAILABLE' }, 503));
    const before = show();
    before.type(before.name, 'Family car');
    const { fixture, page, name, send } = show();
    await send();
    expect(page.querySelector('[role=alert]')).not.toBeNull();
    const button = (place: ParentNode) =>
      [...place.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Discard what you typed');
    button(page)?.click();
    await settled(fixture);
    const question = document.querySelector('mat-dialog-container');
    if (!question) throw new Error('nobody asks');
    button(question)?.click();
    await vi.waitFor(() => expect(name.value).toBe(''));
    await settled(fixture);
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(page.textContent).not.toContain('Write a name for the car.');
    expect(document.activeElement).toBe(name);
  });
});
