import { TestBed } from '@angular/core/testing';
import { UserManager } from 'oidc-client-ts';
import { surroundings } from '../../../testing/server';
import { SignIn } from './sign-in';

/** The real sign-in is tried in the browser tests; here it is about what happens around it. */
describe('SignIn', () => {
  const user = (changes = {}) =>
    ({
      access_token: 'secret',
      expired: false,
      profile: { sub: 'anna', name: 'Anna' },
      state: '/orders/new',
      ...changes,
    }) as never;
  const at = (path: string) => history.replaceState(null, '', path);

  beforeEach(() => {
    sessionStorage.clear();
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
    expect(location.pathname + location.search).toBe('/orders/new');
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

  it('a sign-in that does not answer is said', async () => {
    vi.spyOn(UserManager.prototype, 'signinRedirect').mockRejectedValue(new Error('away'));
    const signIn = TestBed.inject(SignIn);
    await signIn.signIn();
    expect(signIn.state()).toBe('failed');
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
});
