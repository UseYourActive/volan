import { inject, Injectable, signal } from '@angular/core';
import { InMemoryWebStorage, type SigninRedirectArgs, User, UserManager, WebStorageStateStore } from 'oidc-client-ts';
import { SETTINGS } from '../settings';
import { Language } from '../texts/language';

/** Says that this tab was signed in before a reload. It holds no key, only the fact. */
const WAS_SIGNED_IN = 'was-signed-in';
const BACK = 'signed-in';
/** What somebody typed and has not saved is kept under names that begin with this and with who typed it. */
const DRAFTS = 'draft:';
const draftsOf = (user: User) => `${DRAFTS}${encodeURIComponent(user.profile.sub)}:`;
/**
 * How long an ended token may still be renewed, in milliseconds. Nobody may wait longer than 15 seconds, and the library
 * notices the end late: it counts one second more than the token lasts, in whole seconds, and looks at its clock only every
 * 5 seconds. That makes up to 6 seconds; one more is for an answer of the sign-in that was on its way for a while.
 */
const PATIENCE = 8_000;

/**
 * `refused`: the sign-in knows who it is, but this account is not invited. `ended`: the person left the page on which
 * Keycloak said why nobody was signed in; the reason does not come along. `failed`: anything else went wrong.
 */
export type SignInState = 'signed-out' | 'signed-in' | 'failed' | 'refused' | 'ended' | 'expired';

/** What an error in the address of the return means. `sign_in_ended` is ours: `baseUrl` in the realm file of Keycloak. */
const ERRORS = new Map<string | null, SignInState>([
  ['access_denied', 'refused'],
  ['sign_in_ended', 'ended'],
]);

/**
 * Signing in with OpenID Connect (code with PKCE). The tokens live only in the memory of the page: a script that gets in
 * somewhere finds nothing to take in the storage. After a reload the sign-in itself still knows the person.
 */
@Injectable({ providedIn: 'root' })
export class SignIn {
  private readonly base = document.baseURI;
  private readonly settings = inject(SETTINGS).signIn;
  private readonly language = inject(Language);
  private readonly manager = this.make();
  private user: User | null = null;
  private ownDrafts: string | null = null;
  /** The sign-in gave a refresh token, and as far as we know it still accepts it. */
  private renewable = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Calls that wait for the new token. */
  private readonly waiting = new Set<() => void>();

  readonly state = signal<SignInState>('signed-out');
  readonly name = signal('');
  /** The way to the sign-in is being opened, which takes a while when it answers slowly. */
  readonly leaving = signal(false);

  token(): string | null {
    return this.user && !this.user.expired ? this.user.access_token : null;
  }

  /** The token for a call. After a sleep it has ended, but is being renewed: then this waits, at most until the time is over. */
  async tokenForCall(): Promise<string | null> {
    if (this.renewable && this.user?.expired) await new Promise<void>((done) => this.waiting.add(done));
    return this.token();
  }

  /**
   * How the names in `sessionStorage` begin under which a form keeps what this person typed. It stays the same when the
   * sign-in runs out: whoever types at that moment loses nothing. Null when nothing may be kept.
   */
  drafts(): string | null {
    return this.ownDrafts;
  }

  /** Runs before the first page: takes the answer of the sign-in, or asks it again after a reload. */
  async start(): Promise<void> {
    const here = location.pathname + location.search;
    try {
      if (location.href.startsWith(this.base + BACK)) {
        const user = await this.manager.signinRedirectCallback();
        history.replaceState(null, '', typeof user.state === 'string' ? user.state : this.base);
        this.accept(user);
        this.manager.events.addUserLoaded((renewed) => this.renew(renewed)); // only now: the first one is no renewal
      } else if (sessionStorage.getItem(WAS_SIGNED_IN)) {
        const shownAgain = this.shownAgain(); // before leaving: signinRedirect itself ends only when the page is shown again
        // Nobody pressed anything, so this way gets no entry of its own: "back" leads to the page before the reloaded one
        await this.leave({ state: here, redirectMethod: 'replace' });
        // The browser is leaving; showing a page now would only flicker. After a fault nobody leaves, and the page says it
        if (this.state() !== 'failed') await shownAgain;
      }
    } catch {
      sessionStorage.removeItem(WAS_SIGNED_IN); // a reload shows the page again and does not leave by itself
      const error = new URLSearchParams(location.search).get('error');
      history.replaceState(null, '', this.base);
      this.state.set(ERRORS.get(error) ?? 'failed');
    }
  }

  /** Leaves the page. Afterwards the person is back at the same place. */
  signIn(to = location.pathname + location.search): Promise<void> {
    return this.leave({ state: to });
  }

  /** As `signIn`, but asks which account: otherwise the one that was refused would be taken again without a question. */
  chooseAnother(): Promise<void> {
    return this.leave({ state: location.pathname + location.search, prompt: 'select_account' });
  }

  async signOut(): Promise<void> {
    sessionStorage.removeItem(WAS_SIGNED_IN);
    this.stopRenewing();
    this.ownDrafts = null; // the form is still there until the browser leaves, and must not keep anything again
    this.removeDrafts();
    try {
      await this.manager.signoutRedirect();
    } catch {
      this.forget('signed-out'); // the sign-in does not answer; here the person is signed out anyway
    }
  }

  /** The server no longer accepts the token, or it has ended and was not renewed. */
  expire(): void {
    if (this.user) this.forget('expired');
  }

  /** The library noticed that the token has ended. After a sleep it begins to renew only at this moment. */
  private ended(): void {
    if (this.renewable) this.timer = setTimeout(() => this.expire(), PATIENCE);
    else this.expire();
  }

  private renew(user: User): void {
    if (this.renewable) this.accept(user);
    else void this.manager.removeUser(); // it answered after signing out; the library must not keep it either
  }

  /** Refused, or no connection: the library does not try again. A token that has not ended yet is good until then. */
  private renewalFailed(): void {
    this.renewable = false;
    if (this.user?.expired) this.expire();
  }

  private stopRenewing(): void {
    this.renewable = false;
    this.manager.stopSilentRenew();
    this.stopWaiting();
  }

  private stopWaiting(): void {
    clearTimeout(this.timer);
    for (const done of this.waiting) done();
    this.waiting.clear();
  }

  private async leave(ask: SigninRedirectArgs): Promise<void> {
    if (this.leaving()) return;
    const { provider } = this.settings;
    this.leaving.set(true);
    sessionStorage.removeItem(WAS_SIGNED_IN); // set again when it worked, so that a refusal does not go round in circles
    try {
      await this.manager.signinRedirect({
        ...ask,
        ui_locales: this.language.code(), // Keycloak has pages of its own, for example for a refusal
        ...(provider ? { extraQueryParams: { kc_idp_hint: provider } } : {}),
      });
    } catch {
      this.state.set('failed');
    } finally {
      this.leaving.set(false); // it failed, or the person came back with the button of the browser
    }
  }

  /** Ends only when the browser brings this page back as it was left, for example with its button "back". */
  private shownAgain(): Promise<void> {
    return new Promise((done) => {
      const shown = ({ persisted }: PageTransitionEvent) => {
        if (!persisted) return; // the first time it is shown
        removeEventListener('pageshow', shown);
        done();
      };
      addEventListener('pageshow', shown);
    });
  }

  private accept(user: User): void {
    this.user = user;
    this.ownDrafts = draftsOf(user);
    this.removeDrafts(this.ownDrafts); // also after a silent renewal: those of the same person stay
    sessionStorage.setItem(WAS_SIGNED_IN, 'yes');
    this.name.set(user.profile.name ?? user.profile.preferred_username ?? user.profile.sub);
    this.state.set('signed-in');
    this.renewable = !!user.refresh_token;
    this.stopWaiting();
  }

  /** All of them, or all but those of one person. */
  private removeDrafts(except?: string): void {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith(DRAFTS) && !(except && key.startsWith(except))) sessionStorage.removeItem(key);
  }

  private forget(state: SignInState): void {
    this.user = null;
    this.stopRenewing();
    void this.manager.removeUser();
    sessionStorage.removeItem(WAS_SIGNED_IN);
    this.name.set('');
    this.state.set(state);
  }

  private make(): UserManager {
    const { authority, clientId, metadata } = this.settings;
    const manager = new UserManager({
      authority,
      client_id: clientId,
      ...(metadata ? { metadata } : {}),
      redirect_uri: this.base + BACK,
      post_logout_redirect_uri: this.base,
      scope: 'openid profile',
      userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
      stateStore: new WebStorageStateStore({ store: sessionStorage }),
      automaticSilentRenew: true,
      monitorSession: false,
      requestTimeoutInSeconds: 15, // as for the services; without it a silent sign-in is waited for without an end
    });
    manager.events.addSilentRenewError(() => this.renewalFailed());
    manager.events.addAccessTokenExpired(() => this.ended());
    return manager;
  }
}
