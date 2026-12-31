import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { car, json, server, settled, surroundings } from '../../../testing/server';
import { Language } from '../../core/texts/language';
import CarsPage from './cars-page';

describe('CarsPage', () => {
  const show = () => {
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const fixture = TestBed.createComponent(CarsPage);
    fixture.autoDetectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...page.querySelectorAll('button')].find((b) => b.textContent?.includes(text));
    return { fixture, page, button, click: (text: string) => button(text)?.click() };
  };
  const rows = (page: HTMLElement) =>
    [...page.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent?.trim()));
  afterEach(() => vi.unstubAllGlobals());

  it('says that something is coming until the server said what there is', async () => {
    let reply = (_answer: Response): void => undefined;
    server(new Promise<Response>((done) => (reply = done)));
    const { fixture, page } = show();
    expect(page.textContent).toContain('Loading your cars');
    expect(page.textContent).not.toContain('no cars yet');
    reply(json({ cars: [] }));
    await settled(fixture);
    expect(page.textContent).toContain('You have no cars yet. Add your first one.');
    expect(page.textContent).not.toContain('Loading');
  });

  it('a failure never looks like an empty list', async () => {
    server(json({ code: 'SYSTEM_UNAVAILABLE', detail: 'java.lang' }, 503), json({ cars: [car()] }));
    const { fixture, page, click } = show();
    await settled(fixture);
    expect(page.textContent).toContain('not available right now');
    expect(page.textContent).not.toMatch(/no cars yet|java/);
    click('Try again');
    await settled(fixture);
    expect(rows(page)).toEqual([['Family car', 'TEST 001']]);
    expect(page.textContent).toContain('1 car');
  });

  it('says it when a car has no plate', async () => {
    server(json({ cars: [car({ plate: undefined })] }));
    const { fixture, page } = show();
    await settled(fixture);
    expect(rows(page)).toEqual([['Family car', 'No plate']]);
  });

  it('opens a car by its name', async () => {
    server(json({ cars: [car()] }));
    const { fixture, page } = show();
    await settled(fixture);
    const link = [...page.querySelectorAll('a')].find((a) => a.textContent?.trim() === 'Family car');
    expect(link?.getAttribute('href')).toBe(`/cars/${car().carId}`);
  });

  it('adds the next page below, also after a failure, and offers no more after the last', async () => {
    let reply = (_answer: Response): void => undefined;
    const asked = server(
      json({ cars: [car()], nextAfter: 7 }),
      json({ code: 'SYSTEM_UNAVAILABLE' }, 503),
      new Promise<Response>((done) => (reply = done)),
    );
    const { fixture, page, button, click } = show();
    await settled(fixture);
    click('Show more');
    await settled(fixture);
    expect(rows(page)).toHaveLength(1);
    expect(page.textContent).toContain('1 car');
    expect(page.textContent).toContain('not available right now');
    click('Try again');
    await fixture.whenStable();
    expect(button('Show more')?.getAttribute('aria-disabled')).toBe('true');
    reply(json({ cars: [car({ carId: 'b', name: 'Old van' })] }));
    await settled(fixture);
    expect(asked.slice(1).map((r) => new URL(r.url).searchParams.get('after'))).toEqual(['7', '7']);
    expect(rows(page).map(([name]) => name)).toEqual(['Family car', 'Old van']);
    expect(page.textContent).not.toContain('Show more');
  });

  it('says which car was added a moment ago, and only then', async () => {
    server(json({ cars: [car()] }), json({ cars: [car()] }));
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    const router = TestBed.inject(Router);
    router.resetConfig([
      { path: 'cars', component: CarsPage },
      { path: '**', children: [] },
    ]);
    const harness = await RouterTestingHarness.create();
    const visit = async (info?: object) => {
      await router.navigate(['/cars'], { info });
      await settled(harness.fixture);
      return (harness.routeNativeElement as HTMLElement).textContent;
    };
    expect(await visit({ added: 'Family car' })).toContain('The car "Family car" was added.');
    await router.navigate(['/elsewhere']);
    expect(await visit()).not.toContain('was added');
  });
});
