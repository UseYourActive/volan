import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  type OnInit,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { answer, Api, type Car } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { CarOutline } from '../../shared/car-outline';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';

const PAGE = 20;

/** The cars of the person, newest first, a page at a time: those in use, or the archived ones. */
@Component({
  selector: 'app-cars-page',
  imports: [CarOutline, Loading, MatButtonModule, Problem, RouterLink],
  templateUrl: './cars-page.html',
  styleUrl: './cars-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CarsPage implements OnInit {
  private readonly api = inject(Api);
  private readonly leaving = new AbortController();
  protected readonly t = inject(Language).texts;

  /** From the route. */
  readonly archived = input(false, { transform: booleanAttribute });

  /** Undefined until the first answer: "nothing there" is said only when the server said so. */
  protected readonly cars = signal<Car[] | undefined>(undefined);
  protected readonly empty = computed(() => this.cars()?.length === 0);
  protected readonly after = signal<number | undefined>(undefined);
  protected readonly loading = signal(false);
  protected readonly problem = signal<unknown>(undefined);
  /** The name of the car that was added a moment ago. */
  protected readonly added = signal('');

  constructor() {
    // It comes with the way here and not with the address or the history, so a reload does not say it again
    const { added } = (inject(Router).currentNavigation()?.extras.info ?? {}) as { added?: string };
    if (added) afterNextRender(() => this.added.set(added));
    inject(DestroyRef).onDestroy(() => this.leaving.abort());
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.problem.set(undefined);
    try {
      const page = await answer(
        this.api.garage.GET('/garage/v1/cars', {
          params: { query: { size: PAGE, after: this.after(), ...(this.archived() && { archived: true }) } },
          signal: this.leaving.signal,
        }),
      );
      this.cars.update((before) => [...(before ?? []), ...page.cars]);
      this.after.set(page.nextAfter);
    } catch (error) {
      if (!this.leaving.signal.aborted) this.problem.set(error);
    } finally {
      this.loading.set(false);
    }
  }
}
