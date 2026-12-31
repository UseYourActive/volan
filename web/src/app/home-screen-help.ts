import { MediaMatcher } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Language } from './core/texts/language';

/** How Volan gets onto the home screen of an iPhone, which never offers it by itself. Not there once it is installed. */
@Component({
  selector: 'app-home-screen-help',
  template: `
    @if (!installed) {
      <details #help (toggle)="open.set(help.open)">
        <summary>{{ t().title }}</summary>
        @if (open()) {
          <p>{{ t().intro }}</p>
          <ol>
            @for (step of t().steps; track $index) {
              <li>{{ step }}</li>
            }
          </ol>
        }
      </details>
    }
  `,
  styles: `
    summary {
      width: fit-content;
      padding: var(--space-1) 0;
      line-height: var(--space-3);
      color: var(--mat-sys-primary);
      cursor: pointer;
    }

    p {
      margin: var(--space-1) 0;
    }

    ol {
      margin: 0;
      padding-inline-start: var(--space-3);
    }

    li {
      margin-bottom: var(--space-1);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeScreenHelp {
  private readonly language = inject(Language);
  protected readonly t = computed(() => this.language.texts().homeScreen);
  /** Closed, the steps are not on the page: a change of colour in there would never end, the browser does not draw it. */
  protected readonly open = signal(false);
  /** Opened from the home screen. It cannot change while the page is open. */
  protected readonly installed = inject(MediaMatcher).matchMedia('(display-mode: standalone)').matches;
}
