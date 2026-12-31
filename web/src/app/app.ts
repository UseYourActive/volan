import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { distinctUntilChanged, filter, map, skip } from 'rxjs';
import { SETTINGS } from './core/settings';
import { SignIn } from './core/sign-in/sign-in';
import { Language } from './core/texts/language';
import { HomeScreenHelp } from './home-screen-help';
import { Loading } from './shared/loading';

/** The frame around every page: name, menu, language and sign-in. */
@Component({
  selector: 'app-root',
  imports: [HomeScreenHelp, Loading, MatButtonModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly language = inject(Language);
  protected readonly signIn = inject(SignIn);
  protected readonly t = this.language.texts;
  protected readonly why = computed(() => {
    const { signInFailed, signInExpired, signInRefused, signInEnded, pleaseSignIn } = this.t().app;
    return {
      failed: signInFailed,
      refused: signInRefused,
      ended: signInEnded,
      expired: signInExpired,
      'signed-out': pleaseSignIn,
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

  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    const injector = inject(Injector);
    // Without it a screen reader stays silent when the page changes, and the keyboard starts from the old place
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        // A choice within a page changes only what stands after the "?", and keeps the focus
        map(({ urlAfterRedirects }) => urlAfterRedirects.split(/[?#]/)[0]),
        distinctUntilChanged(),
        skip(1),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => afterNextRender(() => this.toContent(), { injector }));
  }

  protected toContent(): void {
    this.main().nativeElement.focus({ preventScroll: true });
  }

  protected choose(event: Event): void {
    this.language.choose((event.target as HTMLSelectElement).value);
  }
}
