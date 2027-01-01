import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { surroundings } from '../testing/server';
import { SignIn } from './core/sign-in/sign-in';
import { Language } from './core/texts/language';
import { Menu } from './menu';

describe('Menu', () => {
  const signIn = { name: signal('Anna'), signOut: vi.fn() };
  const show = (language: string) => {
    TestBed.configureTestingModule({ providers: [surroundings, { provide: SignIn, useValue: signIn }] });
    TestBed.inject(Language).choose(language);
    const fixture = TestBed.createComponent(Menu);
    fixture.autoDetectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it.each([
    ['en', 'Main menu', 'What ends next', 'Your cars', 'Account', 'Sign out'],
    ['bg', 'Главно меню', 'Срокове', 'Вашите коли', 'Профил', 'Изход'],
  ])('%s: shows the pages that exist, and names everything', (language, menu, next, cars, account, leave) => {
    const page = show(language);
    const nav = page.querySelector('nav');
    expect(nav?.getAttribute('aria-label')).toBe(menu);
    expect([...(nav?.querySelectorAll('a') ?? [])].map((a) => a.textContent.trim())).toEqual([next, cars]);
    expect([...page.querySelectorAll('button')].map((b) => b.textContent.trim())).toEqual([account, leave]);
  });

  it('keeps the person, the language and signing out behind the button', () => {
    const page = show('en');
    const button = [...page.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Account');
    const behind = page.querySelector(`#${button?.getAttribute('popovertarget')}`);
    expect(behind?.textContent).toContain('Anna');
    expect(behind?.querySelector('select')?.getAttribute('aria-label')).toBe('Language');
    behind?.querySelector('button')?.click();
    expect(signIn.signOut).toHaveBeenCalledOnce();
  });
});
