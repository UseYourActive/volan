import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { CarPicture } from './car-picture';
import { SETTINGS } from './core/settings';
import { SignIn } from './core/sign-in/sign-in';
import { Language } from './core/texts/language';
import { HomeScreenHelp } from './home-screen-help';
import { Loading } from './shared/loading';

/** What somebody sees who is not signed in: why, and the one button that changes it. */
@Component({
  selector: 'app-sign-in-page',
  imports: [CarPicture, HomeScreenHelp, Loading, MatButtonModule],
  templateUrl: './sign-in-page.html',
  styleUrl: './sign-in-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {
  protected readonly signIn = inject(SignIn);
  protected readonly t = inject(Language).texts;
  protected readonly why = computed(() => {
    const { signInFailed, signInExpired, signInRefused, signInEnded, onlyInvited } = this.t().app;
    return {
      failed: signInFailed,
      refused: signInRefused,
      ended: signInEnded,
      expired: signInExpired,
      'signed-out': onlyInvited,
      'signed-in': '',
    }[this.signIn.state()];
  });
  /** The account may be the reason, so the sign-in has to ask for one again. */
  protected readonly otherAccount = computed(() => ['refused', 'ended'].includes(this.signIn.state()));
  private readonly provider = inject(SETTINGS).signIn.provider;
  protected readonly signInText = computed(() => {
    const { signIn, signInWith } = this.t().app;
    return this.provider ? signInWith[this.provider] : signIn;
  });
}
