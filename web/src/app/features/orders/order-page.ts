import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { answer, Api, type Order } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Confirm, type Question } from '../../shared/confirm';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';

@Component({
  selector: 'app-order-page',
  imports: [Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './order-page.html',
  styleUrl: './order-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class OrderPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;

  /** From the address. */
  readonly orderId = input.required<string>();

  /** Belongs to the number in the address: another number throws the old answer away, also one that is still coming. */
  protected readonly order = resource({
    params: () => this.orderId(),
    loader: ({ params: orderId, abortSignal }) =>
      answer(
        this.api.orders.GET('/orders/v1/orders/{orderId}', { params: { path: { orderId } }, signal: abortSignal }),
      ),
  });
  /** What a click did to this order; forgotten with the order. */
  protected readonly cancelled = linkedSignal<string, Order | undefined>({
    source: this.orderId,
    computation: () => undefined,
  });
  protected readonly problem = linkedSignal<string, unknown>({ source: this.orderId, computation: () => undefined });
  protected readonly working = signal(false);

  protected async cancel(orderId: string): Promise<void> {
    const { cancelTitle: title, cancelText: text, cancel: yes, keep: no } = this.t().order;
    const sure = await firstValueFrom(
      this.dialog.open<Confirm, Question, boolean>(Confirm, { data: { title, text, yes, no } }).afterClosed(),
    );
    if (!sure) return;
    this.working.set(true);
    this.problem.set(undefined);
    try {
      const order = await answer(
        this.api.orders.POST('/orders/v1/orders/{orderId}/cancellation', { params: { path: { orderId } } }),
      );
      if (orderId === this.orderId()) this.cancelled.set(order);
    } catch (error) {
      if (orderId === this.orderId()) this.problem.set(error);
    } finally {
      this.working.set(false);
    }
  }
}
