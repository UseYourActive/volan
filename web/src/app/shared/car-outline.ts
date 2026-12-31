import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CAR } from './car-shape';

/** Stands where the picture of a car will be. It says nothing that the words beside it do not say. */
@Component({
  selector: 'app-car-outline',
  template: `
    <svg viewBox="0 30 1000 334" aria-hidden="true">
      <path class="fine" d="M0 361H1000" />
      <path class="fine" [attr.d]="car.glass" />
      <path class="fine" [attr.d]="car.pillars" />
      <path class="dashed" [attr.d]="car.body" />
      @for (x of car.wheels; track x) {
        <circle class="dashed" [attr.cx]="x" cy="290" r="70" />
        <circle class="fine" [attr.cx]="x" cy="290" r="42" />
      }
    </svg>
  `,
  styles: `
    :host,
    svg {
      display: block;
      width: 100%;
    }

    path,
    circle {
      fill: none;
      stroke-width: 2;
    }

    .fine {
      stroke: var(--mat-sys-outline-variant);
    }

    .dashed {
      stroke: var(--mat-sys-outline);
      stroke-dasharray: 10 7;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarOutline {
  protected readonly car = CAR;
}
