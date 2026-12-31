import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { car, json, nothing, server, settled, surroundings } from '../../../testing/server';
import { SignIn } from '../../core/sign-in/sign-in';
import { Language } from '../../core/texts/language';
import EditCarPage from './edit-car-page';

const OTHER = '4f0d6c1e-1111-4222-8333-444455556666';

describe('EditCarPage', () => {
  const show = async (answered = true) => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const fixture = TestBed.createComponent(EditCarPage);
    fixture.componentRef.setInput('carId', car().carId);
    fixture.autoDetectChanges();
    if (answered) await settled(fixture);
    const page = fixture.nativeElement as HTMLElement;
    const values = () => [...page.querySelectorAll('input')].map((field) => field.value);
    const rename = (text: string) => {
      const name = page.querySelector('input');
      if (!name) throw new Error('the field is missing');
      name.value = text;
      name.dispatchEvent(new Event('input'));
    };
    const save = async () => {
      page.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settled(fixture);
    };
    const goTo = async (carId: string) => {
      fixture.componentRef.setInput('carId', carId);
      await settled(fixture);
    };
    const links = () => [...page.querySelectorAll('a')].map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    const formShown = () => page.querySelector('app-car-form')?.matches(':not([hidden])') ?? false;
    const bringBack = async () => {
      [...page.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Bring back')?.click();
      await settled(fixture);
    };
    return { fixture, page, navigate, values, rename, save, goTo, links, formShown, bringBack };
  };
  afterEach(() => vi.unstubAllGlobals());

  it('sends the whole car and goes back to it', async () => {
    const asked = server(json(car({ make: 'Toyota', year: 2015 })), json(car()));
    const { navigate, values, rename, save } = await show();
    expect(values()).toEqual(['Family car', 'TEST 001', 'Toyota', '', '2015']);
    rename('Old van');
    await save();
    expect(asked[1]?.method).toBe('PUT');
    expect(new URL(asked[1]?.url ?? '').pathname).toBe(`/garage/v1/cars/${car().carId}`);
    expect(await asked[1]?.json()).toEqual({ name: 'Old van', plate: 'TEST 001', make: 'Toyota', year: 2015 });
    expect(navigate).toHaveBeenCalledWith(['/cars', car().carId], { replaceUrl: true, info: { saved: true } });
  });

  it('a refusal keeps everything typed', async () => {
    server(json(car()), json({ code: 'SYSTEM_UNAVAILABLE' }, 503));
    const { page, navigate, values, rename, save } = await show();
    rename('Old van');
    await save();
    expect(page.textContent).toContain('not available right now');
    expect(values().slice(0, 2)).toEqual(['Old van', 'TEST 001']);
    expect(page.querySelector('button')?.textContent?.trim()).toBe('Save the changes');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('a car archived meanwhile is offered back instead of the form, and nothing typed is lost', async () => {
    const asked = server(
      json(car()),
      json({ code: 'CAR_ARCHIVED' }, 409),
      json({ code: 'SYSTEM_UNAVAILABLE' }, 503),
      nothing(),
    );
    const { page, values, rename, save, formShown, bringBack } = await show();
    rename('Old van');
    await save();
    expect(page.textContent).toContain('This car is archived. Bring it back to change it.');
    expect(formShown()).toBe(false);
    await bringBack();
    expect(page.textContent).toContain('not available right now');
    expect(formShown()).toBe(false);
    await bringBack();
    expect(asked.slice(2).map((r) => [r.method, new URL(r.url).pathname])).toEqual(
      Array(2).fill(['DELETE', `/garage/v1/cars/${car().carId}/archive`]),
    );
    expect(page.textContent).toContain('The car is back in your list.');
    expect(page.textContent).not.toMatch(/is archived|not available/);
    expect(formShown()).toBe(true);
    expect(values()[0]).toBe('Old van');
  });

  it('a car that is archived already is offered back at once', async () => {
    server(json(car({ archivedAt: '2026-05-02T10:00:00Z' })), nothing());
    const { page, formShown, bringBack } = await show();
    expect(page.textContent).toContain('This car is archived. Bring it back to change it.');
    expect(formShown()).toBe(false);
    await bringBack();
    expect(formShown()).toBe(true);
  });

  it('switches the button off while it saves', async () => {
    let reply = (_answer: Response): void => undefined;
    const asked = server(json(car()), new Promise<Response>((done) => (reply = done)));
    const { fixture, page, save } = await show();
    await save();
    await save();
    expect(page.querySelector('button')?.textContent?.trim()).toBe('Saving the changes');
    expect(page.querySelector('button')?.getAttribute('aria-disabled')).toBe('true');
    expect(asked).toHaveLength(2);
    reply(json(car()));
    await settled(fixture);
  });

  it('shows no form before the car is there', async () => {
    let reply = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (reply = done)));
    const { fixture, page, values, links } = await show(false);
    expect(page.textContent).toContain('Loading the car');
    expect(page.querySelector('form')).toBeNull();
    expect(links()).toEqual([['Back to the car', `/cars/${car().carId}`]]);
    reply(json(car()));
    await settled(fixture);
    expect(values()[0]).toBe('Family car');
  });

  it('a car that does not exist has no form, and the link leads to all cars', async () => {
    server(json({ code: 'CAR_NOT_FOUND' }, 404));
    const { page, links } = await show();
    expect(page.textContent).toContain('This car does not exist.');
    expect(page.querySelector('form, button')).toBeNull();
    expect(links()).toEqual([['All cars', '/cars']]);
  });

  it('a car that could not be loaded can be asked for again', async () => {
    server(json({ code: 'SYSTEM_UNAVAILABLE' }, 503), json(car()));
    const { fixture, page, values } = await show();
    expect(page.querySelector('form')).toBeNull();
    page.querySelector('button')?.click();
    await settled(fixture);
    expect(values()[0]).toBe('Family car');
  });

  it('another address has a form of its own, and a late answer about the car before changes nothing', async () => {
    let late = (_answer: Response): void => undefined;
    server(
      json(car()),
      new Promise<Response>((done) => (late = done)),
      json(car({ carId: OTHER, name: 'Trailer', plate: undefined })),
    );
    const { fixture, page, navigate, values, rename, save, goTo } = await show();
    rename('Old van');
    await save();
    await goTo(OTHER);
    expect(values().slice(0, 2)).toEqual(['Trailer', '']);
    expect(page.querySelector('button')?.textContent?.trim()).toBe('Save the changes');
    late(json({ code: 'SYSTEM_UNAVAILABLE' }, 503));
    await settled(fixture);
    expect(page.textContent).not.toContain('not available');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('whoever left while it was saved is not fetched back', async () => {
    let late = (_answer: Response): void => undefined;
    server(json(car()), new Promise<Response>((done) => (late = done)));
    const { fixture, navigate, save } = await show();
    await save();
    fixture.destroy();
    late(json(car()));
    await settled({ whenStable: () => Promise.resolve() });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('neither keeps what is typed over a known car nor puts a draft into it', async () => {
    sessionStorage.setItem(
      'draft:anna:car',
      JSON.stringify({ values: { name: 'Old', plate: '', make: '', model: '', year: '', fuel: null }, key: 'k' }),
    );
    const before = { ...sessionStorage };
    vi.spyOn(SignIn.prototype, 'drafts').mockReturnValue('draft:anna:');
    server(json(car()));
    const { page, values, rename } = await show();
    expect(values()[0]).toBe('Family car');
    expect(page.textContent).not.toContain('We kept what you typed.');
    rename('Old van');
    expect({ ...sessionStorage }).toEqual(before);
    sessionStorage.clear();
    vi.restoreAllMocks();
  });
});
