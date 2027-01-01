import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { json, reminder, server, settled, surroundings } from '../testing/server';
import { SignIn, type SignInState } from './core/sign-in/sign-in';
import { Language } from './core/texts/language';
import { Menu } from './menu';

describe('Menu', () => {
  const signIn = {
    name: signal('Anna'),
    signOut: vi.fn(),
    state: signal<SignInState>('signed-out'),
    tokenForCall: () => Promise.resolve('token'),
  };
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

  describe('with reminders', () => {
    beforeEach(() => signIn.state.set('signed-in'));
    afterEach(() => {
      signIn.state.set('signed-out');
      vi.unstubAllGlobals();
    });
    const after = async (language: string, answer: Response) => {
      const asked = server(answer);
      const page = show(language);
      await settled({ whenStable: () => vi.waitFor(() => expect(asked).toHaveLength(1)) });
      const entries = [...page.querySelectorAll('nav a')];
      /** What is seen, and what a screen reader says. */
      const texts = (hidden: string) =>
        entries.map((entry) => {
          const copy = entry.cloneNode(true) as HTMLElement;
          copy.querySelectorAll(hidden).forEach((e) => e.remove());
          return copy.textContent.trim().replace(/\s+/g, ' ');
        });
      return { seen: texts('.cdk-visually-hidden'), heard: texts('[aria-hidden=true]') };
    };

    it.each([
      ['en', 1, 'What ends next 1', 'What ends next 1 reminder', 'Your cars'],
      ['en', 2, 'What ends next 2', 'What ends next 2 reminders', 'Your cars'],
      ['bg', 1, 'Срокове 1', 'Срокове 1 напомняне', 'Вашите коли'],
      ['bg', 2, 'Срокове 2', 'Срокове 2 напомняния', 'Вашите коли'],
    ])('%s: the number of %i open ones, also as a word', async (language, count, seen, heard, cars) => {
      const reminders = Array.from({ length: count }, (_, i) => reminder({ reminderId: `made-up ${i}` }));
      expect(await after(language, json({ reminders }))).toEqual({ seen: [seen, cars], heard: [heard, cars] });
    });

    it.each([
      ['none', json({ reminders: [] })],
      ['a failure', json({ code: 'SYSTEM_UNAVAILABLE' }, 503)],
    ])('%s: no number', async (_, answer) => {
      const names = ['What ends next', 'Your cars'];
      expect(await after('en', answer)).toEqual({ seen: names, heard: names });
    });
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
