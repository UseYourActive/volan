import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, type ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { SignIn } from './core/sign-in/sign-in';
import type { Texts } from './core/texts/en';
import { Language } from './core/texts/language';
import { Reminders } from './features/deadlines/reminders';
import { LanguageChoice } from './language-choice';

interface Entry {
  path: string;
  name: (texts: Texts) => string;
  /** The lines of a picture of 24 by 24. */
  icon: string;
  /** The number of open reminders stands beside it. */
  counted?: true;
}

/** The pages of the menu, in this order. A new page adds its line here, once it exists. Its name fits a phone (D1.3). */
const PAGES: Entry[] = [
  {
    path: '/',
    name: (t) => t.deadlines.menu,
    icon: 'M4 6H20V20H4ZM4 10.5H20M8 3.5V6M16 3.5V6M12 13V15.5L14 17',
    counted: true,
  },
  {
    path: '/cars',
    name: (t) => t.cars.title,
    icon: 'M4 18V12.5L6.2 6.5H17.8L20 12.5V18ZM4 12.5H20M6 18V20M18 18V20M7 15.3H8.5M15.5 15.3H17',
  },
];

/** From here on the menu is at the left, as in menu.scss. */
const WIDE = '(width >= 840px)';

/** At the left of a wide window, at the bottom of a phone. Only for somebody who is signed in. */
@Component({
  selector: 'app-menu',
  imports: [LanguageChoice, MatButtonModule, RouterLink, RouterLinkActive],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Menu {
  protected readonly signIn = inject(SignIn);
  protected readonly t = inject(Language).texts;
  protected readonly pages = PAGES;
  private readonly open = inject(Reminders).open;
  protected readonly reminders = computed(() => this.open().length);
  private readonly account = viewChild<ElementRef<HTMLElement>>('account');

  constructor() {
    // Whoever turns the phone while it is open: the browser keeps an open popover above the page, there over the menu
    inject(BreakpointObserver)
      .observe(WIDE)
      .pipe(
        filter(({ matches }) => matches),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.account()?.nativeElement.hidePopover());
  }
}
