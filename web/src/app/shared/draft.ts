import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormGroup, FormGroupDirective } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { SignIn } from '../core/sign-in/sign-in';
import { Language } from '../core/texts/language';
import { Confirm, type Question } from './confirm';

type Values = Record<string, unknown>;

/** What was sent last, and its key. */
interface Sent {
  content: string;
  key: string;
}

interface Kept {
  values: Values;
  key: string;
  sent?: Sent;
}

const isObject = (value: unknown): value is Values =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A field that begins with a text always holds one; one that begins empty (null) may hold anything simple. */
const fits = (value: unknown, first: unknown) =>
  value === null
    ? typeof first !== 'string'
    : typeof value !== 'object' && (first === null || typeof value === typeof first);

/** The draft in this text, or nothing when it is broken or from a form with other fields. */
function read(text: string, first: Values): Kept | undefined {
  try {
    const kept: unknown = JSON.parse(text);
    if (!isObject(kept) || !isObject(kept['values']) || typeof kept['key'] !== 'string' || !kept['key']) return;
    const { values, key, sent } = kept;
    const names = Object.keys(first);
    if (Object.keys(values).length !== names.length) return;
    if (!names.every((name) => Object.hasOwn(values, name) && fits(values[name], first[name]))) return;
    if (sent === undefined) return { values, key };
    if (!isObject(sent) || typeof sent['content'] !== 'string' || typeof sent['key'] !== 'string') return;
    return { values, key, sent: { content: sent['content'], key: sent['key'] } };
  } catch {
    return;
  }
}

/**
 * Keeps what is typed into a form for something new, so that it is there again after the sign-in ran out: in this tab,
 * for this person, until it is saved or discarded. It also has the idempotency key of the form. Only for something new:
 * over something that exists, an old draft could write what is out of date.
 *
 * The page makes it as a field, `open`s it with the form, shows `app-draft-note` above the fields, sends with `keyFor`
 * and calls `forget` when it is saved. The values of the form are texts, numbers, yes or no, or null; a file is not kept.
 */
export class Draft {
  private readonly signIn = inject(SignIn);
  private readonly leaving = inject(DestroyRef);
  private readonly drafts = this.signIn.drafts();
  private readonly place: string;
  private form?: FormGroup;
  private first: Values = {};
  private key = crypto.randomUUID() as string;
  private sent?: Sent;
  private saved = false;

  /** What the person has to know: typed values were put back, or were discarded. */
  readonly told = signal<'kept' | 'discarded' | undefined>(undefined);

  /** @param name of the form; one that belongs to a car also has the `carId` in it */
  constructor(name: string) {
    this.place = `${this.drafts}${name}`;
  }

  /** Puts back what was typed before, and keeps every change from now on. The form has its first values by then. */
  open(form: FormGroup): void {
    this.form = form;
    this.first = form.getRawValue() as Values;
    this.restore(form);
    form.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe(() => this.changed(form));
  }

  /** These values come next and are not typed by the person: a form that has only them is still as it was opened. */
  proposed(values: Values): void {
    this.first = { ...this.first, ...values };
  }

  /**
   * The key to send this content with: one key for one content. When an answer is lost and the person sends the same
   * again, the server recognises it and adds nothing twice; a changed form is something else.
   */
  keyFor(content: unknown): string {
    const text = JSON.stringify(content);
    if (this.sent?.content === text) this.key = this.sent.key;
    else if (this.sent?.key === this.key) this.key = crypto.randomUUID();
    this.sent = { content: text, key: this.key };
    this.write();
    return this.key;
  }

  /** It is saved: nothing is kept any more, also when somebody types until the page is gone. */
  forget(): void {
    this.saved = true;
    this.remove();
  }

  /** Empties the form as if it had just been opened. */
  discard(form: FormGroupDirective): void {
    this.sent = undefined;
    form.resetForm(this.first); // a change as every other: it makes a new key and removes the draft
    this.told.set('discarded');
  }

  private restore(form: FormGroup): void {
    if (!this.mayKeep()) return;
    const text = sessionStorage.getItem(this.place);
    if (text === null) return;
    const kept = read(text, this.first);
    if (!kept) return this.remove();
    form.setValue(kept.values, { emitEvent: false }); // no change, or it would get a new key
    this.key = kept.key;
    this.sent = kept.sent;
    this.told.set('kept');
  }

  private changed(form: FormGroup): void {
    this.key = crypto.randomUUID();
    if (JSON.stringify(form.getRawValue()) === JSON.stringify(this.first)) this.remove();
    else this.write();
  }

  private write(): void {
    if (!this.form || this.saved || !this.mayKeep()) return;
    const kept: Kept = { values: this.form.getRawValue() as Values, key: this.key, sent: this.sent };
    try {
      sessionStorage.setItem(this.place, JSON.stringify(kept));
    } catch {
      this.remove(); // no room, or not allowed: better none than an old one
    }
  }

  private remove(): void {
    if (this.drafts) sessionStorage.removeItem(this.place);
  }

  /** Not after signing out, and not when somebody else signed in meanwhile. */
  private mayKeep(): boolean {
    return !!this.drafts && this.drafts === this.signIn.drafts();
  }
}

/** Says above the fields that typed values were put back, and offers to discard them. */
@Component({
  selector: 'app-draft-note',
  imports: [MatButtonModule],
  template: `
    <p role="status" [class.told]="draft().told()">
      @switch (draft().told()) {
        @case ('kept') {
          {{ t().draft.kept }}
        }
        @case ('discarded') {
          {{ t().draft.discarded }}
        }
      }
    </p>
    @if (draft().told() === 'kept') {
      <button matButton="outlined" type="button" [disabled]="working()" disabledInteractive (click)="discard()">
        {{ t().draft.discard }}
      </button>
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: var(--reading);
    }

    p {
      margin: 0;
    }

    .told {
      margin-bottom: var(--space-1);
    }

    button {
      margin-bottom: var(--space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DraftNote {
  private readonly dialog = inject(MatDialog);
  protected readonly t = inject(Language).texts;

  readonly draft = input.required<Draft>();
  readonly form = input.required<FormGroupDirective>();
  /** While it is being saved there is nothing to discard. */
  readonly working = input(false);
  readonly discarded = output();

  protected async discard(): Promise<void> {
    if (this.working() || !(await this.isSure())) return;
    this.draft().discard(this.form());
    this.discarded.emit();
  }

  private async isSure(): Promise<boolean> {
    const { discardTitle: title, discardText: text, discard: yes, keep: no } = this.t().draft;
    const question = this.dialog.open<Confirm, Question, boolean>(Confirm, { data: { title, text, yes, no } });
    return (await firstValueFrom(question.afterClosed())) === true;
  }
}
