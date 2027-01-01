import { DestroyRef, Directive, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder } from '@angular/forms';
import type { Paper, PaperDetails, PaperKind } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import type { Draft } from '../../shared/draft';

/** What the form of a paper begins with: a known paper, or what is already said about a new one. */
export type Beginning = Partial<Paper> & { kind: PaperKind };

/** What the forms of all kinds of papers get from their page and give back. The page sends it and says what became of it. */
@Directive()
export abstract class KindForm {
  protected readonly build = inject(NonNullableFormBuilder);
  protected readonly leaving = inject(DestroyRef);
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;

  readonly carId = input.required<string>();
  /** What the form is filled with, once: a later value does not overwrite what was typed. */
  readonly paper = input.required<Beginning>();
  /** Keeps what is typed, only for a new paper: over a known one it could write what is old. */
  readonly draft = input<Draft>();
  readonly button = input.required<string>();
  readonly working = input(false);
  readonly problem = input<unknown>();
  /** Only what is right, without the fields that are empty. */
  readonly send = output<PaperDetails>();
  /** The person discarded what was typed. */
  readonly discarded = output();

  protected priceToType(cents: number | null | undefined): string {
    return typeof cents === 'number' ? this.language.moneyToType(cents) : '';
  }
}
