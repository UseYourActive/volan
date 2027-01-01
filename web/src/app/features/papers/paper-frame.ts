import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  contentChild,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  type OnInit,
  output,
  signal,
  TemplateRef,
} from '@angular/core';
import { FormGroupDirective } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { Language } from '../../core/texts/language';
import { type Draft, DraftNote } from '../../shared/draft';
import { Problem } from '../../shared/problem';
import { SteadyPress } from '../../shared/steady-press';

/**
 * What the forms of all kinds of papers share: the note about a draft, "More", the error, the button, and the way to the
 * first wrong field. It stands on the `form` itself. A template `#more` holds the fields behind "More"; every field has
 * the name of its control as `name`.
 */
@Component({
  // It is the form itself and not an element inside it
  selector: 'form[appPaperFrame]',
  imports: [DraftNote, MatButtonModule, NgTemplateOutlet, Problem, SteadyPress],
  template: `
    @if (draft(); as draft) {
      <app-draft-note
        [class.quiet]="!draft.told()"
        [draft]="draft"
        [form]="shown"
        [working]="working()"
        (discarded)="empty()"
      />
    }
    <ng-content />
    @if (more(); as more) {
      <details #details [open]="open()" (toggle)="open.set(details.open)">
        <summary>{{ t().paperForm.more }}</summary>
        <!-- Closed, the fields are not on the page: the browser does not draw them, and a change of their colours would never end -->
        @if (open()) {
          <div class="fields"><ng-container [ngTemplateOutlet]="more" /></div>
        }
      </details>
    }
    @if (problem()) {
      <app-problem [error]="problem()" />
    }
    <div class="actions">
      <button appSteadyPress matButton="filled" type="submit" [disabled]="working() || waiting()" disabledInteractive>
        {{ waiting() ? t().paperForm.waiting : button() }}
      </button>
    </div>
  `,
  styleUrl: './paper-frame.scss',
  host: { '(submit)': 'check()', novalidate: '' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaperFrame implements OnInit {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly leaving = inject(DestroyRef);
  protected readonly shown = inject(FormGroupDirective);
  protected readonly t = inject(Language).texts;

  readonly draft = input<Draft>();
  readonly button = input.required<string>();
  readonly working = input(false);
  readonly problem = input<unknown>();
  /** The names of the fields behind "More". */
  readonly behind = input<readonly string[]>([]);
  /** With a value in one of these, "More" is open from the beginning. Without them, with one in a field behind it. */
  readonly opening = input<readonly string[]>();
  /** What has to be over before the fields are looked at, such as an answer that fills some of them. With false nothing is sent. */
  readonly ready = input<() => Promise<boolean>>(() => Promise.resolve(true));
  /** Every field is right. */
  readonly checked = output();
  /** The person discarded what was typed. */
  readonly discarded = output();

  protected readonly more = contentChild<unknown, TemplateRef<unknown>>('more', { read: TemplateRef });
  protected readonly open = signal(false);
  protected readonly waiting = signal(false);

  ngOnInit(): void {
    this.open.set((this.opening() ?? this.behind()).some((name) => !!this.shown.control.get(name)?.value));
  }

  protected empty(): void {
    this.discarded.emit();
    this.element.querySelector<HTMLElement>('[name]')?.focus(); // the button that had the focus is gone
  }

  protected async check(): Promise<void> {
    if (this.working() || this.waiting()) return;
    this.waiting.set(true);
    const ready = await this.ready()();
    this.waiting.set(false);
    if (!ready || this.leaving.destroyed) return;
    const { control } = this.shown;
    if (control.valid) return this.checked.emit();
    control.markAllAsTouched();
    if (this.behind().some((name) => control.get(name)?.invalid)) this.open.set(true);
    afterNextRender(() => this.goToWrong(), { injector: this.injector });
  }

  private goToWrong(): void {
    [...this.element.querySelectorAll<HTMLElement>('[name]')]
      .find((field) => this.shown.control.get(field.getAttribute('name') ?? '')?.invalid)
      ?.focus();
  }
}
