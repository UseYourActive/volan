import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Language } from './core/texts/language';

@Component({
  selector: 'app-language-choice',
  template: `
    <select [attr.aria-label]="language.texts().app.language" [value]="language.code()" (change)="choose($event)">
      @for (one of language.all; track one.code) {
        <option [value]="one.code" [selected]="one.code === language.code()">{{ one.name }}</option>
      }
    </select>
  `,
  styles: `
    select {
      font: var(--mat-sys-body-medium);
      min-height: var(--touch);
      padding: 0 var(--space-1);
      color: inherit;
      background: transparent;
      border: var(--line-of-control);
      border-radius: var(--round);
    }

    option {
      color: var(--mat-sys-on-surface);
      background: var(--mat-sys-surface);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageChoice {
  protected readonly language = inject(Language);

  protected choose(event: Event): void {
    this.language.choose((event.target as HTMLSelectElement).value);
  }
}
