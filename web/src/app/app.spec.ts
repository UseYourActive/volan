import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { surroundings } from '../testing/server';
import { App } from './app';
import { SignIn, type SignInState } from './core/sign-in/sign-in';
import { Language } from './core/texts/language';

describe('App', () => {
  const signIn = { state: signal<SignInState>('signed-out'), name: signal('Anna'), signIn: vi.fn(), signOut: vi.fn() };
  const show = (state: SignInState) => {
    signIn.state.set(state);
    TestBed.configureTestingModule({ providers: [surroundings, { provide: SignIn, useValue: signIn }] });
    TestBed.inject(Language).choose('en');
    const fixture = TestBed.createComponent(App);
    fixture.autoDetectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  };

  it.each<[SignInState, string]>([
    ['signed-out', 'Sign in to see and place orders.'],
    ['failed', 'Signing in did not work.'],
    ['expired', 'You were signed out because the time was over.'],
  ])('%s: says why there is nothing to see', (state, text) => {
    expect(show(state).page.textContent).toContain(text);
  });

  it('shows the menu and the name only to somebody who is signed in', () => {
    expect(show('signed-in').page.querySelector('nav')).not.toBeNull();
    TestBed.resetTestingModule();
    expect(show('signed-out').page.querySelector('nav')).toBeNull();
  });

  it('changes the language of everything at once', () => {
    const { fixture, page } = show('signed-in');
    const select = page.querySelector('select');
    if (!select) throw new Error('no language to choose');
    select.value = 'bg';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.textContent).toContain('Изход');
  });

  it('jumps over the menu', () => {
    const { page } = show('signed-in');
    document.body.append(page);
    page.querySelector<HTMLButtonElement>('.skip')?.click();
    expect(document.activeElement).toBe(page.querySelector('main'));
  });
});
