import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CAR } from './shared/car-shape';

/** The large picture of the page for signing in. It leaves the window on the right, as in the drawing. Only decoration. */
@Component({
  selector: 'app-car-picture',
  template: `
    <svg viewBox="30 30 860 334" aria-hidden="true">
      <path class="ground" d="M30 361H890" />
      <path
        class="dark"
        d="M151 300V292A89 89 0 0 1 329 292V300ZM681 300V288A89 89 0 0 1 859 288V300ZM320 286H690V302H320Z"
      />
      <path class="body" [attr.d]="car.body" />
      <path class="low" d="M322 268L686 262L682 288L328 296Z" />
      <path
        class="light"
        d="M62 200C180 166 420 170 640 166C760 164 880 162 946 176L950 188C860 176 700 178 560 182C400 186 200 184 58 212Z"
      />
      <path class="glass" [attr.d]="car.glass" />
      <path class="between" [attr.d]="car.pillars" />
      <path class="edge" [attr.d]="car.doors" />
      <path class="edge" d="M354 124C330 140 280 152 226 160" />
      <path class="handle" d="M510 200H556M666 198H712" />
      <path class="mirror" d="M396 137C392 120 404 112 424 113C436 114 438 124 434 137Z" />
      <path class="lamp" d="M66 196C86 184 112 176 142 171C140 184 122 196 72 206Z" />
      <path class="dark" d="M50 236L104 232C108 246 104 256 96 262L52 264Z" />
      @for (x of car.wheels; track x) {
        <svg:g [attr.transform]="'translate(' + x + ' 290)'">
          <circle class="tyre" r="70" />
          <circle class="rim" r="50" />
          <circle class="dark" r="43" />
          @for (turn of spokes; track turn) {
            <path class="rim" d="M-9 0L-6 -46H6L9 0Z" [attr.transform]="'rotate(' + turn + ')'" />
          }
          <circle class="rim" r="13" />
          <circle class="dark" r="5" />
        </svg:g>
      }
    </svg>
  `,
  styles: `
    :host {
      --paint: color-mix(in srgb, var(--mat-sys-outline) 58%, var(--mat-sys-inverse-on-surface));
      /* Lighter in the dark, or the tyres are lost in the ground */
      --night: light-dark(
        color-mix(in srgb, var(--mat-sys-scrim) 82%, var(--mat-sys-outline)),
        color-mix(in srgb, var(--mat-sys-scrim) 55%, var(--mat-sys-outline))
      );
    }

    :host,
    svg {
      display: block;
      width: 100%;
    }

    .body {
      fill: var(--paint);
    }

    .low {
      fill: color-mix(in srgb, var(--paint) 80%, var(--mat-sys-scrim));
    }

    .light {
      fill: color-mix(in srgb, var(--paint) 80%, var(--mat-sys-on-primary));
    }

    .glass,
    .dark,
    .tyre {
      fill: var(--night);
    }

    .rim,
    .lamp {
      fill: color-mix(in srgb, var(--paint) 45%, var(--mat-sys-on-primary));
    }

    .mirror {
      fill: color-mix(in srgb, var(--paint) 60%, var(--mat-sys-scrim));
    }

    .ground,
    .edge,
    .handle,
    .between {
      fill: none;
      stroke: color-mix(in srgb, var(--paint) 60%, var(--mat-sys-scrim));
      stroke-width: 2;
    }

    .between {
      stroke: var(--paint);
      stroke-width: 9;
    }

    .handle {
      stroke-width: 8;
      stroke-linecap: round;
    }

    .ground {
      stroke: var(--mat-sys-outline-variant);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarPicture {
  protected readonly car = CAR;
  protected readonly spokes = [0, 72, 144, 216, 288];
}
