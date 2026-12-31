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
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { distinctUntilChanged, filter, map, skip } from 'rxjs';
import { SignIn } from './core/sign-in/sign-in';
import { Language } from './core/texts/language';
import { LanguageChoice } from './language-choice';
import { Menu } from './menu';
import { SignInPage } from './sign-in-page';

/** The frame around every page: the menu, or the page for signing in. */
@Component({
  selector: 'app-root',
  imports: [LanguageChoice, Menu, RouterOutlet, SignInPage],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.signed-in]': 'signedIn()' },
})
export class App {
  private readonly signIn = inject(SignIn);
  protected readonly t = inject(Language).texts;
  protected readonly signedIn = computed(() => this.signIn.state() === 'signed-in');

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
}
