import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { car, json, server, settled, surroundings } from '../../../testing/server';
import { Language } from '../../core/texts/language';
import NewCarPage from './new-car-page';

describe('NewCarPage', () => {
  const show = () => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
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
    expect(page.textContent).toContain('This car was already sent with other details.');
    expect([name.value, plate.value]).toEqual(['Family car', 'TEST 001']);
  });
});
