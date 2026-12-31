import { inject, Injectable, signal } from '@angular/core';
import { InMemoryWebStorage, User, UserManager, WebStorageStateStore } from 'oidc-client-ts';
import { SETTINGS } from '../settings';

/** Says that this tab was signed in before a reload. It holds no key, only the fact. */
const WAS_SIGNED_IN = 'was-signed-in';
const BACK = 'signed-in';

export type SignInState = 'signed-out' | 'signed-in' | 'failed' | 'expired';

/**
 * Signing in with OpenID Connect (code with PKCE). The tokens live only in the memory of the page: a script that gets in
 * somewhere finds nothing to take in the storage. After a reload the sign-in itself still knows the person.
 */
@Injectable({ providedIn: 'root' })
export class SignIn {
  private readonly base = document.baseURI;
  private readonly manager = this.make();
  private user: User | null = null;

  readonly state = signal<SignInState>('signed-out');
  readonly name = signal('');

  token(): string | null {
    return this.user && !this.user.expired ? this.user.access_token : null;
  }

  /** Runs before the first page: takes the answer of the sign-in, or asks it again after a reload. */
  async start(): Promise<void> {
    const here = location.pathname + location.search;
    try {
      if (location.href.startsWith(this.base + BACK)) {
        const user = await this.manager.signinRedirectCallback();
        history.replaceState(null, '', typeof user.state === 'string' ? user.state : this.base);
        this.accept(user);
      } else if (sessionStorage.getItem(WAS_SIGNED_IN)) {
        await this.signIn(here);
        await new Promise(() => undefined); // the browser is leaving; showing something now would only flicker
      }
    } catch {
      if (location.href.startsWith(this.base + BACK)) history.replaceState(null, '', this.base);
      this.state.set('failed');
    }
  }

  /** Leaves the page. Afterwards the person is back at the same place. */
  async signIn(to = location.pathname + location.search): Promise<void> {
    sessionStorage.removeItem(WAS_SIGNED_IN); // set again when it worked, so that a refusal does not go round in circles
    try {
      await this.manager.signinRedirect({ state: to });
    } catch {
      this.state.set('failed');
    }
  }

  async signOut(): Promise<void> {
    sessionStorage.removeItem(WAS_SIGNED_IN);
    try {
      await this.manager.signoutRedirect();
    } catch {
      this.forget('signed-out'); // the sign-in does not answer; here the person is signed out anyway
    }
  }

  /** The server no longer accepts the token. */
  expire(): void {
    if (this.user) this.forget('expired');
  }

  private accept(user: User): void {
    this.user = user;
    sessionStorage.setItem(WAS_SIGNED_IN, 'yes');
    this.name.set(user.profile.name ?? user.profile.preferred_username ?? user.profile.sub);
    this.state.set('signed-in');
  }

  private forget(state: SignInState): void {
    this.user = null;
    sessionStorage.removeItem(WAS_SIGNED_IN);
    this.name.set('');
    this.state.set(state);
  }

  private make(): UserManager {
    const { authority, clientId, metadata } = inject(SETTINGS).signIn;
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
    });
    manager.events.addUserLoaded((user) => this.accept(user));
    manager.events.addAccessTokenExpired(() => this.expire());
    return manager;
  }
}
