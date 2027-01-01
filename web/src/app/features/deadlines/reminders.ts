import { computed, DestroyRef, DOCUMENT, effect, inject, Injectable, resource, untracked } from '@angular/core';
import { answer, Api, type Reminder } from '../../core/api/api';
import { SignIn } from '../../core/sign-in/sign-in';

/** Whoever goes back and forth between tabs does not ask the service each time. */
const PAUSE = 60_000;

/**
 * The open reminders of the person, for the first page and the number in the menu. They are read at the start, when the
 * page becomes visible again, then at most once a minute, and after a car or a paper was changed here: otherwise the
 * reminder of a paper that was just renewed would still be there.
 */
@Injectable({ providedIn: 'root' })
export class Reminders {
  private readonly api = inject(Api);
  private readonly signIn = inject(SignIn);
  private readonly document = inject(DOCUMENT);

  private askedAt = 0;
  /** How many changes there had been when they were last asked for. */
  private changesBefore = 0;
  private readonly list = resource({
    params: () => (this.signIn.state() === 'signed-in' ? 'open' : undefined),
    loader: async ({ abortSignal }) => {
      this.askedAt = Date.now();
      this.changesBefore = this.api.deadlineChanges();
      return (await answer(this.api.garage.GET('/garage/v1/reminders', { signal: abortSignal }))).reminders;
    },
  });

  /** In the order of the service: the soonest first. Empty also while nothing is known, see `problem` and `isFirst`. */
  readonly open = computed<readonly Reminder[]>(() => (this.list.hasValue() ? this.list.value() : []));
  readonly problem = this.list.error;
  readonly isLoading = this.list.isLoading;
  /** Nothing was ever answered, neither reminders nor a failure. */
  readonly isFirst = computed(() => this.list.status() === 'loading');

  constructor() {
    const shown = () => {
      if (this.document.visibilityState === 'visible' && Date.now() - this.askedAt >= PAUSE) this.read();
    };
    this.document.addEventListener('visibilitychange', shown);
    inject(DestroyRef).onDestroy(() => this.document.removeEventListener('visibilitychange', shown));
    effect(() => {
      // While they are read for the first time `reload` does nothing, so it comes after that
      if (this.api.deadlineChanges() !== this.changesBefore && !this.isFirst()) untracked(() => this.read());
    });
  }

  /** What is shown stays until the answer is there. */
  read(): void {
    this.list.reload();
  }

  async markSeen({ reminderId }: Reminder): Promise<void> {
    await answer(this.api.garage.PUT('/garage/v1/reminders/{reminderId}/seen', { params: { path: { reminderId } } }));
    this.remove(reminderId);
  }

  /** Only for a reminder of a part. */
  async markPaid({ reminderId, carId, paperId, dueOn }: Reminder): Promise<void> {
    await answer(
      this.api.garage.PUT('/garage/v1/cars/{carId}/papers/{paperId}/payments/{dueOn}', {
        params: { path: { carId, paperId, dueOn } },
        body: { paid: true },
      }),
    );
    this.remove(reminderId);
  }

  private remove(reminderId: string): void {
    if (!this.list.hasValue()) return;
    const reading = this.list.isLoading();
    this.list.update((all) => all?.filter((one) => one.reminderId !== reminderId));
    // The change above gave up an answer that was on its way, and that could still have had this one
    if (reading) this.read();
  }
}
