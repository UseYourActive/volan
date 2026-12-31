import { MediaMatcher } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { Language } from './core/texts/language';
import { HomeScreenHelp } from './home-screen-help';

describe('HomeScreenHelp', () => {
  const show = (installed: boolean) => {
    const matchMedia = (query: string) => ({ matches: installed && query === '(display-mode: standalone)' });
    TestBed.configureTestingModule({ providers: [{ provide: MediaMatcher, useValue: { matchMedia } }] });
    TestBed.inject(Language).choose('en');
    const fixture = TestBed.createComponent(HomeScreenHelp);
    fixture.autoDetectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const open = () => {
      const help = page.querySelector('details');
      if (!help) throw new Error('no help to open');
      help.open = true;
      help.dispatchEvent(new Event('toggle'));
      fixture.detectChanges();
    };
    return { fixture, page, open };
  };

  it('says in four steps how Volan gets onto the home screen', () => {
    const { page, open } = show(false);
    expect(page.querySelector('li')).toBeNull();
    open();
    expect(page.querySelector('summary')?.textContent).toBe('Put Volan on the home screen');
    const steps = [...page.querySelectorAll('li')].map((li) => li.textContent);
    expect(steps).toHaveLength(4);
    expect(steps[2]).toContain('Add to Home Screen');
  });

  it('is told in Bulgarian too', () => {
    const { fixture, page, open } = show(false);
    open();
    TestBed.inject(Language).choose('bg');
    fixture.detectChanges();
    expect(page.querySelector('summary')?.textContent).toBe('Сложете Volan на началния екран');
    expect(page.querySelectorAll('li')).toHaveLength(4);
    expect(page.querySelector('li')?.textContent).toBe('Отворете тази страница в Safari.');
  });

  it('is not there when Volan was opened from the home screen', () => {
    expect(show(true).page.textContent.trim()).toBe('');
  });
});
