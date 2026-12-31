import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { answer, Api } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Problem } from '../../shared/problem';

const MOST_LINES = 50;

@Component({
  selector: 'app-new-order-page',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, Problem, ReactiveFormsModule],
  templateUrl: './new-order-page.html',
  styleUrl: './new-order-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NewOrderPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly build = inject(NonNullableFormBuilder);
  protected readonly t = inject(Language).texts;

  protected readonly form = this.build.group({ items: this.build.array([this.line()]) });
  protected readonly working = signal(false);
  protected readonly problem = signal<unknown>(undefined);
  protected readonly mostLines = MOST_LINES;

  /**
   * One key for one content. When an answer is lost and the person clicks again, the server recognises the order and
   * does not place a second one; a changed form is another order.
   */
  private key = crypto.randomUUID();

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => (this.key = crypto.randomUUID()));
  }

  protected get lines() {
    return this.form.controls.items;
  }

  protected add(): void {
    this.lines.push(this.line());
  }

  protected async place(): Promise<void> {
    if (this.working()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.working.set(true);
    this.problem.set(undefined);
    try {
      const order = await answer(
        this.api.orders.POST('/orders/v1/orders', {
          params: { header: { 'Idempotency-Key': this.key } },
          body: this.form.getRawValue(),
        }),
      );
      await this.router.navigate(['/orders', order.orderId], { replaceUrl: true });
    } catch (error) {
      this.problem.set(error);
    } finally {
      this.working.set(false);
    }
  }

  private line() {
    return this.build.group({
      sku: ['', [Validators.required, Validators.pattern(/^[A-Z]{3}-[0-9]{4}$/)]],
      quantity: [1, [Validators.required, Validators.min(1), Validators.max(99), Validators.pattern(/^\d+$/)]],
    });
  }
}
