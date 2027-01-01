import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { expensesOf } from './expenses-of-car';

/** As many as there are kinds of papers, which stand beside them. */
const NEWEST = 4;

/** On the page of a car: what was paid last, and the way to all expenses. */
@Component({
  selector: 'app-last-expenses',
  imports: [Loading, Problem, RouterLink],
  template: `
    <section aria-labelledby="last-expenses">
      <h2 id="last-expenses">{{ t().expenses.last.title }}</h2>
      @if (expenses.isLoading()) {
        <app-loading [text]="t().expenses.last.loading" />
      } @else if (expenses.error()) {
        <app-problem [error]="expenses.error()" canRepeat (again)="expenses.reload()" />
      } @else if (rows().length) {
        <ul>
          @for (row of rows(); track row.expenseId) {
            <li>
              <div class="what">
                <p>{{ row.title }}</p>
                <p class="day">{{ row.day }}</p>
              </div>
              <p class="price">{{ row.price }}</p>
            </li>
          }
        </ul>
      } @else {
        <p>{{ t().expenses.last.empty }}</p>
      }
      <a [routerLink]="['/cars', carId(), 'expenses']">{{ t().expenses.title }}</a>
    </section>
  `,
  styles: `
    section {
      max-width: var(--reading);
      margin-bottom: var(--space-2);
    }

    h2 {
      font: var(--mat-sys-title-large);
      margin: 0 0 var(--space-1);
    }

    ul {
      margin: 0;
      padding: 0;
      list-style: none;
      border-top: var(--line);
    }

    li {
      display: flex;
      justify-content: space-between;
      gap: var(--space-3);
      padding: var(--space-2) 0;
      border-bottom: var(--line);
    }

    p {
      margin: 0;
    }

    /* A title can be one word of 100 letters */
    .what {
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .day {
      color: var(--mat-sys-on-surface-variant);
    }

    .price {
      white-space: nowrap;
    }

    a {
      display: inline-flex;
      align-items: center;
      min-height: var(--touch);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LastExpenses {
  private readonly api = inject(Api);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;

  readonly carId = input.required<string>();

  protected readonly expenses = resource({
    params: () => this.carId(),
    loader: async ({ params, abortSignal }) =>
      (await expensesOf(this.api, params, { history: false, size: NEWEST }, abortSignal)).expenses,
  });
  protected readonly rows = computed(() =>
    (this.expenses.hasValue() ? this.expenses.value() : []).map(({ expenseId, title, spentOn, totalCents }) => ({
      expenseId,
      title,
      day: this.language.day(spentOn),
      price: this.language.money(totalCents),
    })),
  );
}
