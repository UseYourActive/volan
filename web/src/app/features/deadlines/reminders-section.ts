import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Language } from '../../core/texts/language';
import { Loading } from '../../shared/loading';
import { Problem } from '../../shared/problem';
import { ReminderEntry } from './reminder-entry';
import { Reminders } from './reminders';

/** So many are shown at first: what ends next stands below them, and should not be far away. */
const PAGE = 5;

/** The open reminders above everything else on the first page. Without any there is nothing, and a failure says so. */
@Component({
  selector: 'app-reminders-section',
  imports: [Loading, MatButtonModule, Problem, ReminderEntry],
  template: `
    @if (reminders.problem()) {
      <section aria-labelledby="reminders">
        <h2 id="reminders">{{ t().reminders.title }}</h2>
        @if (reminders.isLoading()) {
          <app-loading [text]="t().reminders.loading" />
        } @else {
          <p>{{ t().reminders.failed }}</p>
          <app-problem [error]="reminders.problem()" canRepeat (again)="reminders.read()" />
        }
      </section>
    } @else if (shown().length) {
      <section aria-labelledby="reminders">
        <h2 id="reminders">{{ t().reminders.title }}</h2>
        <!-- design D5.1 exception: each has buttons of its own, and there are no values to compare down a column -->
        <ul>
          @for (reminder of shown(); track reminder.reminderId) {
            <li>
              <app-reminder-entry [reminder]="reminder" (done)="say($event)" (paid)="paid.emit()" />
            </li>
          }
        </ul>
        @if (hasMore()) {
          <p role="status">{{ t().reminders.shown(shown().length, reminders.open().length) }}</p>
          <button matButton="outlined" type="button" (click)="showMore()">{{ t().reminders.more }}</button>
        }
      </section>
    }
    <p #message class="message" role="status" tabindex="-1">{{ said() }}</p>
  `,
  styles: `
    section {
      max-width: var(--reading);
      margin-bottom: var(--space-3);
    }

    h2 {
      font: var(--mat-sys-title-large);
      margin: 0 0 var(--space-1);
    }

    ul {
      margin: 0 0 var(--space-2);
      padding: 0;
      list-style: none;
      border-top: var(--line);
    }

    li {
      padding: var(--space-2) 0;
      border-bottom: var(--line);
    }

    .message {
      max-width: var(--reading);
      margin: 0;
      overflow-wrap: anywhere;

      &:not(:empty) {
        margin-bottom: var(--space-3);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RemindersSection {
  protected readonly reminders = inject(Reminders);
  protected readonly t = inject(Language).texts;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly message = viewChild.required<ElementRef<HTMLElement>>('message');

  readonly paid = output();

  /** What was done last. */
  protected readonly said = signal('');
  private readonly limit = signal(PAGE);
  protected readonly shown = computed(() => this.reminders.open().slice(0, this.limit()));
  protected readonly hasMore = computed(() => this.reminders.open().length > this.limit());

  protected showMore(): void {
    this.limit.update((limit) => limit + PAGE);
  }

  /** The button that was pressed goes away with its reminder, and the keyboard would begin at the top of the page again. */
  protected say(what: string): void {
    this.said.set(what);
    const { nativeElement: section } = this.host;
    if (section.contains(section.ownerDocument.activeElement))
      this.message().nativeElement.focus({ preventScroll: true });
  }
}
