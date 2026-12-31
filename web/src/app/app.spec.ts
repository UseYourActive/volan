import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { surroundings } from '../testing/server';
import { App } from './app';
import { SETTINGS } from './core/settings';
import { SignIn, type SignInState } from './core/sign-in/sign-in';
import { Language } from './core/texts/language';

describe('App', () => {
  const signIn = {
    state: signal<SignInState>('signed-out'),
    name: signal('Anna'),
    leaving: signal(false),
    signIn: vi.fn(),
    chooseAnother: vi.fn(),
    signOut: vi.fn(),
  };
  const buttons = (page: HTMLElement) => [...page.querySelectorAll<HTMLButtonElement>('main button')];
  const show = (state: SignInState) => {
    signIn.state.set(state);
    TestBed.configureTestingModule({ providers: [surroundings, { provide: SignIn, useValue: signIn }] });
    TestBed.inject(Language).choose('en');
    const fixture = TestBed.createComponent(App);
    fixture.autoDetectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  };

  it.each<[SignInState, string]>([
    ['signed-out', 'Volan is for invited people.'],
    ['failed', 'Signing in did not work.'],
    ['refused', 'This account is not invited.'],
    ['ended', 'You were not signed in. You can choose another account'],
    ['expired', 'You were signed out because the time was over.'],
  ])('%s: says why there is nothing to see', (state, text) => {
    expect(show(state).page.textContent).toContain(text);
  });

  it('has the language to choose with and without a sign-in', () => {
    expect(show('signed-in').page.querySelectorAll('select')).toHaveLength(1);
    TestBed.resetTestingModule();
    expect(show('signed-out').page.querySelectorAll('select')).toHaveLength(1);
  });

  it('names the provider on the button only where there is one', () => {
    expect(buttons(show('signed-out').page).map((b) => b.textContent.trim())).toEqual(['Sign in']);
    TestBed.resetTestingModule();
    TestBed.overrideProvider(SETTINGS, {
      useValue: { signIn: { authority: 'http://login', clientId: 'web', provider: 'google' } },
    });
    const { fixture, page } = show('signed-out');
    expect(buttons(page).map((b) => b.textContent.trim())).toEqual(['Sign in with Google']);
    TestBed.inject(Language).choose('bg');
    fixture.detectChanges();
    expect(buttons(page).map((b) => b.textContent.trim())).toEqual(['Вход с Google']);
  });

  it('does not say that somebody is not invited, or that something failed, when the reason is not known', () => {
    const { fixture, page } = show('ended');
    expect(page.textContent).not.toMatch(/invited|did not work/);
    TestBed.inject(Language).choose('bg');
    fixture.detectChanges();
    expect(page.textContent).toContain('Не влязохте във Volan.');
    expect(page.textContent).not.toMatch(/поканен|не беше успешен/);
  });

  it.each<SignInState>(['refused', 'ended'])('%s: offers another account, and nothing else', (state) => {
    signIn.chooseAnother.mockClear();
    const [button, ...others] = buttons(show(state).page);
    expect(button?.textContent.trim()).toBe('Choose another account');
    expect(others).toEqual([]);
    button?.click();
    expect(signIn.chooseAnother).toHaveBeenCalledOnce();
    expect(signIn.signIn).not.toHaveBeenCalled();
  });

  it.each<[SignInState, string]>([
    ['signed-out', 'Sign in'],
    ['refused', 'Choose another account'],
    ['ended', 'Choose another account'],
  ])('%s: says that the sign-in is being opened, and switches the button off', (state, name) => {
    const { fixture, page } = show(state);
    expect(page.textContent).not.toContain('Opening the sign-in');
    signIn.leaving.set(true);
    fixture.detectChanges();
    const [button] = buttons(page);
    expect(button?.textContent.trim()).toBe(name);
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(page.textContent).toContain('Opening the sign-in');
    signIn.leaving.set(false);
  });

  it('shows the menu and the name only to somebody who is signed in', () => {
    expect(show('signed-in').page.querySelector('nav')).not.toBeNull();
    TestBed.resetTestingModule();
    expect(show('signed-out').page.querySelector('nav')).toBeNull();
  });

  it.each([
    ['en', 'What ends next', 'Your cars'],
    ['bg', 'Срокове', 'Вашите коли'],
  ])(
    '%s: the name leads to what ends next, the menu there and to the cars, and nothing to the orders',
    (code, next, cars) => {
      const { fixture, page } = show('signed-in');
      TestBed.inject(Language).choose(code);
      fixture.detectChanges();
      const links = [...page.querySelectorAll('a')].map((a) => [a.textContent.trim(), a.getAttribute('href')]);
      expect(links).toEqual([
        ['Volan', '/'],
        [next, '/'],
        [cars, '/cars'],
      ]);
    },
  );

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
