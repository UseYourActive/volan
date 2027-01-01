import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import {
  MatAutocompleteModule,
  type MatAutocompleteSelectedEvent,
  MatAutocompleteTrigger,
} from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput, MatInputModule } from '@angular/material/input';
import { Language } from '../core/texts/language';
import { type Entry, search } from './list-search';
import { Problem } from './problem';

/**
 * A field for one entry of a long list, which is searched while somebody types. It only shows and tells: the component
 * around it keeps the text and the key, decides what a text means when the field is left, and says what is wrong.
 */
@Component({
  selector: 'app-list-field',
  imports: [MatAutocompleteModule, MatFormFieldModule, MatInputModule, Problem],
  templateUrl: './list-field.html',
  styles: `
    mat-form-field {
      width: 100%;
    }

    p {
      margin: 0;
    }

    p:not(:empty) {
      margin-top: var(--space-1);
      font: var(--mat-sys-body-small);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListField {
  protected readonly t = inject(Language).texts;

  readonly name = input.required<string>();
  /** An example, or why the field is off. */
  readonly hint = input.required<string>();
  /** What can be chosen; nothing while the list is not there. */
  readonly entries = input<readonly Entry[]>();
  readonly text = input.required<string>();
  /** The key of the chosen entry, empty for a text that is none. */
  readonly entryKey = input.required<string>();
  /** Nothing can be typed now; the hint says why. The keyboard still reaches the field, so that it is heard. */
  readonly off = input(false);
  readonly loading = input(false);
  /** The text is from before there was a list and is not in it. It may stay. */
  readonly old = input(false);
  /** What is wrong with the text, once the person has to know. */
  readonly wrong = input<string>();
  /** Why the list cannot be loaded. */
  readonly problem = input<unknown>();
  /** The link for somebody whose entry is not in the list, and where it leads. */
  readonly missing = input.required<string>();
  readonly report = input.required<string>();
  /** The link is there as long as the field is on, not only when nothing is found. */
  readonly alwaysReport = input(false, { transform: booleanAttribute });

  readonly typed = output<string>();
  readonly chosen = output<Entry>();
  /** The person is done with this field. Not yet while they press on an entry of the list. */
  readonly left = output();
  readonly again = output();

  /** All of them while an entry is chosen: whoever opens the list then wants another one. */
  protected readonly found = computed(() => {
    const entries = this.off() ? [] : (this.entries() ?? []);
    return this.entryKey() ? [...entries] : search(entries, this.text());
  });
  private readonly nothing = computed(() => !this.off() && !!this.entries() && !this.found().length);
  /** An old text has its hint already, and a wrong one its reason. */
  protected readonly nothingFits = computed(() => this.nothing() && !this.old() && !this.wrong());
  protected readonly shownHint = computed(() => {
    const t = this.t().listField;
    const old = this.old() ? t.old : '';
    if (this.problem()) return `${old} ${t.failed}`.trim();
    return old || (this.loading() ? t.loading : this.hint());
  });
  protected readonly reportShown = computed(
    () => !this.off() && !this.problem() && (this.alwaysReport() || this.nothing()),
  );
  protected readonly nameOf = (entry: Entry | null) => entry?.name ?? '';

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly material = viewChild.required(MatInput);
  private readonly trigger = viewChild.required(MatAutocompleteTrigger);

  constructor() {
    // Without a form control Material does not ask whether the field is wrong
    effect(() => {
      const material = this.material();
      material.errorState = !!this.wrong();
      material.stateChanges.next();
    });
  }

  focus(): void {
    this.field().nativeElement.focus();
  }

  hasFocus(): boolean {
    return document.activeElement === this.field().nativeElement;
  }

  protected choose({ option }: MatAutocompleteSelectedEvent): void {
    this.chosen.emit(option.value as Entry);
  }

  /** A press on an entry takes the focus away while the list is open. Then the list says how it ends: see `closed`. */
  protected blurred(): void {
    if (!this.trigger().panelOpen) this.closed();
  }

  /** After a choice and after Escape the field still has the focus. */
  protected closed(): void {
    if (!this.hasFocus()) this.left.emit();
  }
}
