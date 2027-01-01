import { Directive, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormControl, FormGroup } from '@angular/forms';
import { answer, Api, type PaperProposal, type ProposalQuestion } from '../../core/api/api';
import { KindForm } from './kind-form';

/** The fields that a proposal fills, each with the one that says that the person typed something else there. */
const OWN = { validUntil: 'lastIsOwn', price: 'priceIsOwn' } as const;
type Filled = keyof typeof OWN;
/** An answer that comes sooner is not announced: the sentence would only make the page jump. */
const SOON = 300;

const textOf = (question: ProposalQuestion | undefined) => (question ? JSON.stringify(question) : '');

/**
 * A form that asks the service what follows from the choices of the person, after every change of one. The answer fills
 * the last day, and the price of a vignette, until the person has typed something there. That, and which question is
 * answered, is kept in the form itself, so a draft knows it too: one that was left before the answer came asks again.
 */
@Directive()
export abstract class ProposingForm extends KindForm {
  private readonly api = inject(Api);
  protected readonly proposing = signal<'asking' | 'failed' | undefined>(undefined);
  /** The answer takes so long that the person has to know. */
  protected readonly slow = signal(false);
  /** The question whose answer is on the page or on its way, and the one the form was opened with. */
  private asked = '';
  private first = '';
  private call?: AbortController;
  private answered: Promise<void> = Promise.resolve();
  /** Until then nobody knows which values of a known paper were typed by hand. */
  private compared: Promise<void> = Promise.resolve();

  /** With a control `answered`: the question to which the proposed values in the form belong, or nothing. */
  protected abstract readonly form: FormGroup;
  protected abstract readonly filled: readonly Filled[];
  /** Nothing when something is missing for it. */
  protected abstract question(): ProposalQuestion | undefined;

  protected readonly ready = async (): Promise<void> => {
    while (this.proposing() === 'asking' && this.waits()) await this.answered;
  };

  /** Whether the answer still fills something. */
  protected waits(): boolean {
    return this.filled.some((name) => !this.isOwn(name));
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
      this.asked = textOf(this.question());
      this.compared = this.compare(this.question());
    }
    this.form.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe(() => this.follow());
  }

  protected typed(field: Filled): void {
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

  /** Without a proposal the fields stay empty. One with another first day is complete only when that day is taken over. */
  protected fill(question: ProposalQuestion, proposal: PaperProposal | undefined): void {
    this.offer(proposal, proposal?.validFrom === question.from ? textOf(question) : '');
  }

  /** The service wants another first day. That is the answer to the last question, so it is not asked again. */
  protected begin(question: ProposalQuestion, from: string): void {
    const wasFirst = this.asked === this.first;
    this.asked = textOf({ ...question, from });
    if (wasFirst) this.first = this.asked;
    this.put({ validFrom: from, answered: this.asked });
  }

  private offer(proposal: PaperProposal | undefined, answered: string): void {
    const values = this.valuesOf(proposal);
    const open = this.filled.filter((name) => !this.isOwn(name));
    this.put({ ...Object.fromEntries(open.map((name) => [name, values[name]])), answered });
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
    await this.compared;
    if (signal.aborted) return; // another question came meanwhile, or the page is gone
    this.offer(undefined, ''); // what stands there belongs to an earlier question
    const proposal = await coming;
    if (signal.aborted) return;
    clearTimeout(patience);
    this.fill(question, proposal);
    this.proposing.set(proposal ? undefined : 'failed');
  }

  /** In a known paper, what differs from the proposal was typed by the person. Nothing is changed. */
  private async compare(question: ProposalQuestion | undefined): Promise<void> {
    const values = this.valuesOf(question && (await this.propose(question)));
    for (const name of this.filled) if (this.form.get(name)?.value !== values[name]) this.typed(name);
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

  private valuesOf(proposal: PaperProposal | undefined): Record<Filled, string> {
    return { validUntil: proposal?.validUntil ?? '', price: this.priceToType(proposal?.priceCents) };
  }

  private isOwn(name: Filled): boolean {
    return (this.form.get(OWN[name]) as FormControl<boolean>).value;
  }
}
