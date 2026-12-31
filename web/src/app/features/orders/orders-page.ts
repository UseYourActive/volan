import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { answer, Api, type Order } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';

const PAGE = 20;

/** The orders of the person, newest first, a page at a time. */
@Component({
  selector: 'app-orders-page',
  imports: [Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './orders-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class OrdersPage {
  private readonly api = inject(Api);
  private readonly leaving = new AbortController();
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;

  /** Undefined until the first answer: "nothing there" is said only when the server said so. */
  protected readonly orders = signal<Order[] | undefined>(undefined);
  protected readonly after = signal<number | undefined>(undefined);
  protected readonly loading = signal(false);
  protected readonly problem = signal<unknown>(undefined);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.leaving.abort());
    void this.load();
  }

  protected async load(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.problem.set(undefined);
    try {
      const page = await answer(
        this.api.orders.GET('/orders/v1/orders', {
          params: { query: { size: PAGE, after: this.after() } },
          signal: this.leaving.signal,
        }),
      );
      this.orders.update((before) => [...(before ?? []), ...page.orders]);
      this.after.set(page.nextAfter);
    } catch (error) {
      if (!this.leaving.signal.aborted) this.problem.set(error);
    } finally {
      this.loading.set(false);
    }
  }
}
