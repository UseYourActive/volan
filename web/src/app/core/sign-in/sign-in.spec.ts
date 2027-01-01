import { TestBed } from '@angular/core/testing';
import { UserManager } from 'oidc-client-ts';
import { surroundings } from '../../../testing/server';
import { type Provider, SETTINGS } from '../settings';
import { Language } from '../texts/language';
import { SignIn } from './sign-in';

/** The real sign-in is tried in the browser tests; here it is about what happens around it. */
describe('SignIn', () => {
  const user = (changes = {}) =>
    ({
      access_token: 'secret',
      refresh_token: 'secret too',
      expired: false,
      profile: { sub: 'anna', name: 'Anna' },
      state: '/cars/new',
      ...changes,
    }) as never;
  const at = (path: string) => history.replaceState(null, '', path);

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.setItem('language', 'en');
    document.head.innerHTML = '<base href="/">';
    at('/');
    TestBed.configureTestingModule({ providers: [surroundings] });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.head.innerHTML = '';
  });

  it('comes back to the page where the person was, and forgets the code in the address', async () => {
    vi.spyOn(UserManager.prototype, 'signinRedirectCallback').mockResolvedValue(user());
    at('/signed-in?code=1');
    const signIn = TestBed.inject(SignIn);
    await signIn.start();
    expect(signIn.state()).toBe('signed-in');
    expect(signIn.name()).toBe('Anna');
    expect(signIn.token()).toBe('secret');
    expect(location.pathname + location.search).toBe('/cars/new');
  });

  it('a refused sign-in is said, and not tried again in circles', async () => {
    vi.spyOn(UserManager.prototype, 'signinRedirectCallback').mockRejectedValue(new Error('refused'));
    at('/signed-in?error=1');
    const signIn = TestBed.inject(SignIn);
    await signIn.start();
    expect(signIn.state()).toBe('failed');
    expect(location.pathname).toBe('/');
    expect(sessionStorage.getItem('was-signed-in')).toBeNull();
  });

  it.each([
    ['access_denied', 'refused'],
    ['sign_in_ended', 'ended'],
    ['server_error', 'failed'],
    ['login_required', 'failed'],
  ])('%s at the return is told as %s, and no reload leaves the page by itself', async (error, state) => {
    const leaves = vi.spyOn(UserManager.prototype, 'signinRedirect').mockResolvedValue();
    sessionStorage.setItem('was-signed-in', 'yes');
    at(`/signed-in?error=${error}`);
    const signIn = TestBed.inject(SignIn);
    await signIn.start();
    expect(signIn.state()).toBe(state);
    expect(location.pathname + location.search).toBe('/');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [surroundings] });
    const afterReload = TestBed.inject(SignIn);
    await afterReload.start();
    expect(afterReload.state()).toBe('signed-out');
    expect(leaves).not.toHaveBeenCalled();
  });

  describe('leads', () => {
    const leaves = (provider?: Provider) => {
      const settings = { signIn: { authority: 'http://login', clientId: 'web', ...(provider ? { provider } : {}) } };
      TestBed.overrideProvider(SETTINGS, { useValue: settings });
      return vi.spyOn(UserManager.prototype, 'signinRedirect').mockResolvedValue();
    };

    it('straight to the provider when there is one', async () => {
      const asked = leaves('google');
      await TestBed.inject(SignIn).signIn('/cars');
      expect(asked).toHaveBeenCalledExactlyOnceWith({
        state: '/cars',
        ui_locales: 'en',
        extraQueryParams: { kc_idp_hint: 'google' },
      });
    });

    it('to the sign-in itself without a provider', async () => {
      const asked = leaves();
      await TestBed.inject(SignIn).signIn('/cars');
      expect(asked).toHaveBeenCalledExactlyOnceWith({ state: '/cars', ui_locales: 'en' });
    });

    it('to the choice of an account when another one is wanted', async () => {
      const asked = leaves('google');
      await TestBed.inject(SignIn).chooseAnother();
      expect(asked).toHaveBeenCalledExactlyOnceWith({
        state: '/',
        prompt: 'select_account',
        ui_locales: 'en',
        extraQueryParams: { kc_idp_hint: 'google' },
      });
    });
  });

  describe.each(['en', 'bg'])('tells the sign-in the language %s', (code) => {
    it.each<[string, (signIn: SignIn) => Promise<void>]>([
      ['signing in', (signIn) => signIn.signIn()],
      ['choosing another account', (signIn) => signIn.chooseAnother()],
    ])('when %s, as it is chosen at that moment', async (_, leave) => {
      const asked = vi.spyOn(UserManager.prototype, 'signinRedirect').mockResolvedValue();
      const signIn = TestBed.inject(SignIn);
      TestBed.inject(Language).choose(code);
      await leave(signIn);
      expect(asked).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ ui_locales: code }));
    });

    it('after a reload', async () => {
      const asked = vi.spyOn(UserManager.prototype, 'signinRedirect').mockRejectedValue(new Error('away'));
      localStorage.setItem('language', code);
      sessionStorage.setItem('was-signed-in', 'yes');
      await TestBed.inject(SignIn).start();
      expect(asked).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ ui_locales: code }));
    });
  });

  it('a sign-in that does not answer is said', async () => {
    vi.spyOn(UserManager.prototype, 'signinRedirect').mockRejectedValue(new Error('away'));
    const signIn = TestBed.inject(SignIn);
    await signIn.signIn();
    expect(signIn.state()).toBe('failed');
  });

  it('a reload while the sign-in does not answer goes on to the page, and says it', async () => {
    vi.spyOn(UserManager.prototype, 'signinRedirect').mockRejectedValue(new Error('away'));
    sessionStorage.setItem('was-signed-in', 'yes');
    at('/cars/new');
    const signIn = TestBed.inject(SignIn);
    await signIn.start();
    expect(signIn.state()).toBe('failed');
    expect(location.pathname).toBe('/cars/new');
  });

  it('a reload takes the place of the page in the history and comes back to the whole address', async () => {
    const asked = vi.spyOn(UserManager.prototype, 'signinRedirect').mockRejectedValue(new Error('away'));
    sessionStorage.setItem('was-signed-in', 'yes');
    at('/cars/new?x=1');
    await TestBed.inject(SignIn).start();
    expect(asked).toHaveBeenCalledExactlyOnceWith({
      state: '/cars/new?x=1',
      redirectMethod: 'replace',
      ui_locales: 'en',
    });
  });

  it.each<[string, (signIn: SignIn) => Promise<void>]>([
    ['signing in', (signIn) => signIn.signIn()],
    ['choosing another account', (signIn) => signIn.chooseAnother()],
  ])('%s by button adds to the history, so that "back" leads to the welcome page', async (_, leave) => {
    const asked = vi.spyOn(UserManager.prototype, 'signinRedirect').mockResolvedValue();
    await leave(TestBed.inject(SignIn));
    expect(asked).toHaveBeenCalledOnce();
    expect(asked.mock.calls[0]?.[0]).not.toHaveProperty('redirectMethod');
  });

  it('a reload that leaves shows no page, until the browser brings it back', async () => {
    vi.spyOn(UserManager.prototype, 'signinRedirect').mockResolvedValue();
    sessionStorage.setItem('was-signed-in', 'yes');
    const signIn = TestBed.inject(SignIn);
    let shown = false;
    const start = signIn.start().then(() => (shown = true));
    const turn = () => new Promise((done) => setTimeout(done));
    await turn();
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
    await turn();
    expect(shown).toBe(false);
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    await start;
    expect(signIn.state()).toBe('signed-out');
  });

  it('a reload that leaves shows the page when the browser brings it back, also when that ends the leaving', async () => {
    // As the real one: it ends with the same event that says that the page is shown again
    const leaves = vi
      .spyOn(UserManager.prototype, 'signinRedirect')
      .mockImplementation(() => new Promise((done) => addEventListener('pageshow', () => done(), { once: true })));
    sessionStorage.setItem('was-signed-in', 'yes');
    const signIn = TestBed.inject(SignIn);
    const start = signIn.start();
    await vi.waitFor(() => expect(leaves).toHaveBeenCalledOnce());
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    await start;
    expect([signIn.leaving(), signIn.state()]).toEqual([false, 'signed-out']);
  });

  it('is leaving until it failed, and a second press asks nothing more', async () => {
    let fail: (reason: Error) => void = () => undefined;
    const asked = vi
      .spyOn(UserManager.prototype, 'signinRedirect')
      .mockReturnValue(new Promise((_, reject) => (fail = reject)));
    const signIn = TestBed.inject(SignIn);
    const first = signIn.signIn();
    expect(signIn.leaving()).toBe(true);
    await signIn.signIn();
    expect(asked).toHaveBeenCalledOnce();
    fail(new Error('away'));
    await first;
    expect([signIn.leaving(), signIn.state()]).toEqual([false, 'failed']);
  });

  it('gives no token that has ended, and forgets everything when the server refuses it', async () => {
    vi.spyOn(UserManager.prototype, 'signinRedirectCallback').mockResolvedValue(user({ expired: true }));
    at('/signed-in?code=1');
    const signIn = TestBed.inject(SignIn);
    await signIn.start();
    expect(signIn.token()).toBeNull();
    signIn.expire();
    expect([signIn.state(), signIn.name(), sessionStorage.getItem('was-signed-in')]).toEqual(['expired', '', null]);
  });

  it('signs out here also when the sign-in does not answer', async () => {
    vi.spyOn(UserManager.prototype, 'signinRedirectCallback').mockResolvedValue(user());
    vi.spyOn(UserManager.prototype, 'signoutRedirect').mockRejectedValue(new Error('away'));
    at('/signed-in?code=1');
    const signIn = TestBed.inject(SignIn);
    await signIn.start();
    await signIn.signOut();
    expect(signIn.state()).toBe('signed-out');
    expect(signIn.token()).toBeNull();
  });

  /** Signed in as Anna. What the library reports is played: a renewed token, a renewal that failed, and the end of the token. */
  const annaIsIn = async (changes = {}) => {
    const anna = { ...(user(changes) as object), expired: false };
    vi.spyOn(UserManager.prototype, 'signinRedirectCallback').mockResolvedValue(anna as never);
    const addUserLoaded = vi.fn<(renewed: (user: never) => void) => void>();
    const addSilentRenewError = vi.fn<(failed: () => void) => void>();
    const addAccessTokenExpired = vi.fn<(ended: () => void) => void>();
    const events = {
      addUserLoaded,
      addSilentRenewError,
      addAccessTokenExpired,
      addAccessTokenExpiring: vi.fn(),
      removeAccessTokenExpiring: vi.fn(),
    };
    vi.spyOn(UserManager.prototype, 'events', 'get').mockReturnValue(events as never);
    at('/signed-in?code=1');
    const signIn = TestBed.inject(SignIn);
    await signIn.start();
    return {
      signIn,
      renew: (changes = {}) => addUserLoaded.mock.calls[0]?.[0](user(changes)),
      fail: () => addSilentRenewError.mock.calls[0]?.[0](),
      /** The time of the token is over. The library notices it a little later. */
      over: () => (anna.expired = true),
      noticed: () => addAccessTokenExpired.mock.calls[0]?.[0](),
    };
  };

  describe('when the token has ended', () => {
    const NEW = { access_token: 'new' };
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('after a sleep, waits for the renewal and stays signed in', async () => {
      const { signIn, renew, over, noticed } = await annaIsIn();
      over();
      noticed();
      vi.advanceTimersByTime(7_999);
      expect([signIn.state(), signIn.token()]).toEqual(['signed-in', null]);
      renew(NEW);
      vi.advanceTimersByTime(60_000);
      expect([signIn.state(), signIn.token()]).toEqual(['signed-in', 'new']);
    });

    it('after a sleep, says it as soon as the renewal is refused', async () => {
      const { signIn, fail, over, noticed } = await annaIsIn();
      over();
      noticed();
      expect(signIn.state()).toBe('signed-in');
      fail();
      expect(signIn.state()).toBe('expired');
    });

    it('after a sleep, says it without an answer after 8 seconds, and a later answer signs nobody in', async () => {
      const forgotten = vi.spyOn(UserManager.prototype, 'removeUser');
      const { signIn, renew, over, noticed } = await annaIsIn();
      over();
      noticed();
      vi.advanceTimersByTime(8_000);
      expect(signIn.state()).toBe('expired');
      forgotten.mockClear();
      renew(NEW);
      expect([signIn.state(), signIn.token()]).toEqual(['expired', null]);
      expect(forgotten).toHaveBeenCalledOnce();
    });

    it('a renewal refused before the end leaves the token until then', async () => {
      const { signIn, fail, over, noticed } = await annaIsIn();
      fail();
      expect([signIn.state(), signIn.token()]).toEqual(['signed-in', 'secret']);
      over();
      noticed();
      expect(signIn.state()).toBe('expired');
    });

    it('says it at once when the sign-in gave no refresh token', async () => {
      const { signIn, over, noticed } = await annaIsIn({ refresh_token: undefined });
      over();
      noticed();
      expect(signIn.state()).toBe('expired');
    });

    it('a call waits for the new token, also before the library noticed the end', async () => {
      const { signIn, renew, over } = await annaIsIn();
      expect(await signIn.tokenForCall()).toBe('secret');
      over();
      const token = signIn.tokenForCall();
      renew(NEW);
      expect(await token).toBe('new');
    });

    it('a call does not wait longer than the page', async () => {
      const { signIn, over, noticed } = await annaIsIn();
      over();
      const token = signIn.tokenForCall();
      noticed();
      vi.advanceTimersByTime(8_000);
      expect(await token).toBeNull();
      expect(await signIn.tokenForCall()).toBeNull();
    });

    it.each([
      ['does not answer', () => Promise.reject(new Error('away')), 'signed-out'],
      ['has not answered yet', () => new Promise<void>(() => undefined), 'signed-in'],
    ])('a renewal that answers after signing out changes nothing, when the sign-in %s', async (_, reply, state) => {
      vi.spyOn(UserManager.prototype, 'signoutRedirect').mockImplementation(reply);
      const { signIn, renew, over, noticed } = await annaIsIn();
      const forgotten = vi.spyOn(UserManager.prototype, 'removeUser');
      over();
      noticed();
      void signIn.signOut();
      await vi.advanceTimersByTimeAsync(0);
      expect(signIn.state()).toBe(state);
      forgotten.mockClear();
      renew(NEW);
      await vi.advanceTimersByTimeAsync(60_000);
      expect([signIn.state(), signIn.token(), signIn.drafts()]).toEqual([state, null, null]);
      expect(sessionStorage.getItem('was-signed-in')).toBeNull();
      expect(forgotten).toHaveBeenCalledOnce();
    });
  });

  describe('what was typed into forms', () => {
    const ANNAS = 'draft:anna:car';
    /** Signed in as Anna, with a draft of hers and something that is no draft. */
    const signedIn = () => {
      sessionStorage.setItem(ANNAS, 'typed');
      sessionStorage.setItem('other', 'stays');
      return annaIsIn();
    };
    const left = () => Object.keys(sessionStorage).filter((key) => key.startsWith('draft:'));

    it('stays when the same person signs in, is renewed silently, and when the time is over', async () => {
      const { signIn, renew } = await signedIn();
      expect([signIn.drafts(), left()]).toEqual(['draft:anna:', [ANNAS]]);
      renew();
      expect(left()).toEqual([ANNAS]);
      signIn.expire();
      expect([signIn.drafts(), left()]).toEqual(['draft:anna:', [ANNAS]]);
    });

    it.each(['ben', 'ann', 'anna:car', 'anna%'])('is deleted when somebody else is signed in: %s', async (sub) => {
      const { signIn, renew } = await signedIn();
      renew({ profile: { sub } });
      expect(left()).toEqual([]);
      expect(signIn.drafts()).toBe(`draft:${encodeURIComponent(sub)}:`);
      expect(sessionStorage.getItem('other')).toBe('stays');
    });

    it.each([
      ['answers', () => Promise.resolve()],
      ['does not answer', () => Promise.reject(new Error('away'))],
      ['has not answered yet', () => new Promise<void>(() => undefined)],
    ])('is deleted at once on signing out, and nothing new is kept, when the sign-in %s', async (_, reply) => {
      vi.spyOn(UserManager.prototype, 'signoutRedirect').mockImplementation(reply);
      const { signIn } = await signedIn();
      void signIn.signOut();
      expect([signIn.drafts(), left()]).toEqual([null, []]);
      expect(sessionStorage.getItem('other')).toBe('stays');
    });
  });
});
