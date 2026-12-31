import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, type ValidatorFn } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { answer, Api } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { Problem } from '../../shared/problem';

const LONGEST_NAME = 60;
const LONGEST_PLATE = 12;

/** Spaces at the ends do not count, because they are not sent. */
const textOf = (field: AbstractControl) => (field.value as string).trim();
const needed: ValidatorFn = (field) => (textOf(field) ? null : { missing: true });
const atMost =
  (length: number): ValidatorFn =>
  (field) =>
    textOf(field).length > length ? { long: true } : null;

@Component({
  selector: 'app-new-car-page',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, Problem, ReactiveFormsModule],
  templateUrl: './new-car-page.html',
  styleUrl: './new-car-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NewCarPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly build = inject(NonNullableFormBuilder);
  protected readonly t = inject(Language).texts;

  protected readonly form = this.build.group({
    name: ['', [needed, atMost(LONGEST_NAME)]],
    plate: ['', [atMost(LONGEST_PLATE)]],
  });
  protected readonly working = signal(false);
  protected readonly problem = signal<unknown>(undefined);
  private readonly nameField = viewChild.required<ElementRef<HTMLInputElement>>('name');
  private readonly plateField = viewChild.required<ElementRef<HTMLInputElement>>('plate');

  /**
   * One key for one content. When an answer is lost and the person clicks again, the server recognises the car and
   * does not add a second one; a changed form is another car.
   */
  private key = crypto.randomUUID();

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => (this.key = crypto.randomUUID()));
  }

  protected async add(): Promise<void> {
    if (this.working()) return;
    const { name, plate } = this.form.controls;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      (name.invalid ? this.nameField() : this.plateField()).nativeElement.focus();
      return;
    }
    this.working.set(true);
    this.problem.set(undefined);
    try {
      const car = await answer(
        this.api.garage.POST('/garage/v1/cars', {
          params: { header: { 'Idempotency-Key': this.key } },
          body: { name: textOf(name), ...(textOf(plate) ? { plate: textOf(plate) } : {}) },
        }),
      );
      await this.router.navigate(['/cars'], { replaceUrl: true, info: { added: car.name } });
    } catch (error) {
      this.problem.set(error);
    } finally {
      this.working.set(false);
    }
  }
}
