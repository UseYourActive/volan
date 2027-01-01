import { Directive, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormControl, FormGroup } from '@angular/forms';
import { answer, Api, type PaperProposal, type ProposalQuestion } from '../../core/api/api';
import { KindForm } from './kind-form';

/** The days of the parts, in the order they are paid. */
export const PARTS = ['part1', 'part2', 'part3', 'part4'] as const;
export type Part = (typeof PARTS)[number];
/** The fields that the person can change too, each with the one that says that they typed something else there. */
const OWN = {
  validUntil: 'lastIsOwn',
  price: 'priceIsOwn',
  part1: 'part1IsOwn',
  part2: 'part2IsOwn',
  part3: 'part3IsOwn',
  part4: 'part4IsOwn',
} as const;
type Typed = keyof typeof OWN;
/** What a proposal fills. Of the discount a form only tells. */
export type Filled = Typed | 'discountUntil' | 'discountPercent';
const canBeTyped = (name: Filled): name is Typed => name in OWN;
/** An answer that comes sooner is not announced: the sentence would only make the page jump. */
const SOON = 300;

const textOf = (question: ProposalQuestion | undefined) => (question ? JSON.stringify(question) : '');

/**
 * A form that asks the service what follows from the choices of the person, after every change of one. The answer fills
 * the last day, the price of a vignette and the days of the parts, until the person has typed something there. That, and which question is
 * answered, is kept in the form itself, so a draft knows it too: one that was left before the answer came asks again.
 */
@Directive()
export abstract class ProposingForm extends KindForm {
  private readonly api = inject(Api);
  protected readonly proposing = signal<'asking' | 'failed' | 'unsure' | undefined>(undefined);
  /** The answer takes so long that the person has to know. */
  protected readonly slow = signal(false);
  /** The question whose answer is on the page or on its way, and the one the form was opened with. */
  private asked = '';
  private first = '';
  private call?: AbortController;
  private answered: Promise<void> = Promise.resolve();
  /** A known paper as it was opened, as long as nobody knows which of its values were typed by hand. */
  private opened?: { question: ProposalQuestion; values: Record<Filled, string> };
  /** On its way to find that out. */
  private comparing?: Promise<void>;

  /** With a control `answered`: the question to which the proposed values in the form belong, or nothing. */
  protected abstract readonly form: FormGroup;
  protected abstract readonly filled: readonly Filled[];
  /** Nothing when something is missing for it. */
  protected abstract question(): ProposalQuestion | undefined;

  /** No, when stored values came back while the person waited: they have to see first that these are to be checked. */
  protected readonly ready = async (): Promise<boolean> => {
    let waited = false;
    while (this.proposing() === 'asking' && this.waits()) {
      waited = true;
      await this.answered;
    }
    return !(waited && this.proposing() === 'unsure');
  };

  /** Whether the answer still fills something. */
  protected waits(): boolean {
    return this.toFill().length > 0;
  }

  /** Once the form has its first values. */
  protected start(): void {
    const draft = this.draft();
    this.first = textOf(this.question());
    draft?.open(this.form);
    this.leaving.onDestroy(() => this.call?.abort());
    if (draft) {
      this.asked = (this.form.get('answered') as FormControl<string>).value;
      this.follow();
    } else {
      this.open();
    }
    this.form.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe(() => this.follow());
  }

  protected typed(field: Typed): void {
    this.form.get(OWN[field])?.setValue(true);
  }

  /** The form is as it was opened, so what belongs to it is proposed again. */
  protected empty(): void {
    this.discarded.emit();
    if (this.proposing() !== 'asking') this.asked = '';
    this.follow();
  }

  /** Asks when the question is another one than before. */
  protected follow(): void {
    const question = this.question();
    const asked = textOf(question);
    if (asked === this.asked) return;
    this.asked = asked;
    this.call?.abort();
    this.proposing.set(question && 'asking');
    if (question) this.answered = this.ask(question);
  }

  /**
   * Without a proposal the fields stay empty, but what may have been typed by hand comes back. One with another first
   * day is complete only when that day is taken over.
   */
  protected fill(question: ProposalQuestion, proposal: PaperProposal | undefined): void {
    this.offer(
      this.opened?.values ?? this.valuesOf(proposal, question),
      proposal?.validFrom === question.from ? textOf(question) : '',
    );
  }

  /** The service wants another first day. That is the answer to the last question, so it is not asked again. */
  protected begin(question: ProposalQuestion, from: string): void {
    const wasFirst = this.asked === this.first;
    this.asked = textOf({ ...question, from });
    if (wasFirst) this.first = this.asked;
    this.put({ validFrom: from, answered: this.asked });
  }

  private offer(values: Record<Filled, string>, answered: string): void {
    this.put({ ...Object.fromEntries(this.toFill().map((name) => [name, values[name]])), answered });
  }

  /** What is proposed for a form that was just opened was typed by nobody. */
  private put(values: Record<string, string>): void {
    if (this.asked === this.first) this.draft()?.proposed(values);
    this.form.patchValue(values);
  }

  private async ask(question: ProposalQuestion): Promise<void> {
    const { signal } = (this.call = new AbortController());
    this.slow.set(false);
    const patience = setTimeout(() => this.slow.set(true), SOON);
    signal.addEventListener('abort', () => clearTimeout(patience));
    const coming = this.propose(question, signal);
    this.offer(this.valuesOf(undefined), ''); // what stands there belongs to an earlier question
    if (this.opened) await (this.comparing ??= this.compare(this.opened));
    const proposal = await coming;
    if (signal.aborted) return; // another question came meanwhile, or the page is gone
    clearTimeout(patience);
    this.fill(question, proposal);
    if (this.opened && this.toFill().length) this.proposing.set('unsure');
    else this.proposing.set(proposal ? undefined : 'failed');
  }

  /** A known paper is not changed by that. What stands in one for which nothing can be asked was typed by the person. */
  private open(): void {
    const question = this.question();
    const typed = this.form.getRawValue() as Partial<Record<Filled, string>>;
    const values = this.valuesOf(undefined);
    for (const name of this.filled) values[name] = typed[name] ?? '';
    this.asked = textOf(question);
    if (question) {
      this.opened = { question, values };
      this.comparing = this.compare(this.opened);
    } else
      this.filled
        .filter(canBeTyped)
        .filter((name) => values[name])
        .forEach((name) => this.typed(name));
  }

  /**
   * In a known paper, what differs from its own proposal was typed by the person, and comes back when another question
   * has emptied it meanwhile. Without an answer nobody knows, and the next question compares again.
   */
  private async compare({ question, values }: NonNullable<typeof this.opened>): Promise<void> {
    const proposal = await this.propose(question);
    this.comparing = undefined;
    if (!proposal) return;
    this.opened = undefined;
    const proposed = this.valuesOf(proposal, question);
    for (const name of this.toFill().filter(canBeTyped))
      if (values[name] !== proposed[name] && !this.wasProposed(name, values[name], proposal))
        this.form.patchValue({ [name]: values[name], [OWN[name]]: true });
    this.compared(proposal, question);
  }

  /** Whether a stored value that is not proposed today can have been proposed on an earlier day. */
  protected wasProposed(_name: Filled, _stored: string, _proposal: PaperProposal): boolean {
    return false;
  }

  /** What the form takes from the proposal of a known paper that nobody changed. */
  protected compared(_proposal: PaperProposal, _question: ProposalQuestion): void {
    // Nothing, unless a form says so
  }

  /** Nothing when it did not work: the person can type everything. */
  private async propose(query: ProposalQuestion, signal?: AbortSignal): Promise<PaperProposal | undefined> {
    const params = { path: { carId: this.carId() }, query };
    try {
      return await answer(this.api.garage.GET('/garage/v1/cars/{carId}/paper-proposal', { params, signal }));
    } catch {
      return undefined;
    }
  }

  /** Without a chosen number of parts nothing is said about them, although the service answers for one. */
  protected valuesOf(proposal: PaperProposal | undefined, question?: ProposalQuestion): Record<Filled, string> {
    const { payments = [], discountUntil, discountPercent } = (question?.parts && proposal) || {};
    const [part1 = '', part2 = '', part3 = '', part4 = ''] = payments;
    return {
      validUntil: proposal?.validUntil ?? '',
      price: this.priceToType(proposal?.priceCents),
      ...{ part1, part2, part3, part4 },
      discountUntil: discountUntil ?? '',
      discountPercent: discountPercent ? String(discountPercent) : '',
    };
  }

  /** What the person has not typed. */
  private toFill(): Filled[] {
    return this.filled.filter((name) => !this.isOwn(name));
  }

  private isOwn(name: Filled): boolean {
    return canBeTyped(name) && this.form.get(OWN[name])?.value === true;
  }
}
