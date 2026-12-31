import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Language } from '../core/texts/language';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <h1>{{ t().app.notFound }}</h1>
    <a routerLink="/orders">{{ t().app.toOrders }}</a>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NotFoundPage {
  protected readonly t = inject(Language).texts;
}
