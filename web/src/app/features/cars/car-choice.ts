import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { answer, Api, type Car } from '../../core/api/api';
import { Language } from '../../core/texts/language';

/** Few, because names can be long and a phone is narrow; every other car is behind "All cars". */
const SHOWN = 3;

/**
 * Above the page of a car: the way to the other cars. When they cannot be read, only "All cars" is there, and the page
 * behind it says what is wrong.
 */
@Component({
  selector: 'app-car-choice',
  imports: [RouterLink],
  template: `
    <nav [attr.aria-label]="t().car.choice">
      @for (one of cars(); track one.carId) {
        <a [routerLink]="['/cars', one.carId]" [attr.aria-current]="one.carId === car()?.carId ? 'page' : null">{{
          one.name
        }}</a>
      }
      <a routerLink="/cars">{{ t().car.back }}</a>
    </nav>
  `,
  styles: `
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--space-3);
      margin-bottom: var(--space-3);
      border-bottom: var(--line);
    }

    /* A name can be one word of 60 letters */
    a {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      min-width: var(--touch);
      min-height: var(--touch);
      overflow-wrap: anywhere;
      text-decoration: none;
      border-bottom: var(--line-of-chosen) solid transparent;
    }

    /* A line, so that nobody needs the colour */
    [aria-current] {
      border-color: currentColor;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarChoice {
  private readonly api = inject(Api);
  protected readonly t = inject(Language).texts;

  /** The open one; undefined as long as it is not read. */
  readonly car = input<Car>();

  private readonly newest = resource({
    loader: async ({ abortSignal }) =>
      (
        await answer(
          this.api.garage.GET('/garage/v1/cars', { params: { query: { size: SHOWN } }, signal: abortSignal }),
        )
      ).cars,
  });
  /** The newest ones. The open car is always one of them, with the name it has now; alone it is no choice. */
  protected readonly cars = computed(() => {
    const open = this.car();
    const newest = this.newest.hasValue() ? this.newest.value() : [];
    if (!open) return [];
    const all = newest.some(({ carId }) => carId === open.carId)
      ? newest.map((one) => (one.carId === open.carId ? open : one))
      : [open, ...newest].slice(0, SHOWN);
    return all.length > 1 ? all : [];
  });
}
