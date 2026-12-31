import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { answer, Api, type CarDetails } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Draft } from '../../shared/draft';
import { CarForm } from './car-form';

@Component({
  selector: 'app-new-car-page',
  imports: [CarForm],
  templateUrl: './new-car-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NewCarPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly t = inject(Language).texts;

  protected readonly working = signal(false);
  protected readonly problem = signal<unknown>(undefined);

  protected readonly draft = new Draft('car');

  protected async add(car: CarDetails): Promise<void> {
    const key = this.draft.keyFor(car);
    this.working.set(true);
    this.problem.set(undefined);
    try {
      const { name } = await answer(
        this.api.garage.POST('/garage/v1/cars', { params: { header: { 'Idempotency-Key': key } }, body: car }),
      );
      this.draft.forget();
      await this.router.navigate(['/cars'], { replaceUrl: true, info: { added: name } });
    } catch (error) {
      this.problem.set(error);
    } finally {
      this.working.set(false);
    }
  }
}
