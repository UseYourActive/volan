import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  type OnInit,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { answer, Api, type Car } from '../../core/api/api';
import { Language } from '../../core/texts/language';
import { ListField } from '../../shared/list-field';
import { type Entry, meant } from '../../shared/list-search';
import type { CarFields } from './car-fields';

/** Where somebody tells us what is missing. Everybody can read it, so nothing else about the car goes there. */
const REPORT = 'https://github.com/UseYourActive/volan/issues/new';
const reportOf = (title: string) =>
  `${REPORT}?${new URLSearchParams({ template: 'idea.yml', title, idea: title }).toString()}`;
const quoted = (text: string) => (text ? ` "${text}"` : '');

/**
 * The make of a car and, below it, the models of this make. Only an entry of the lists counts, or the text that the
 * car already has from before there were lists.
 */
@Component({
  selector: 'app-make-and-model',
  imports: [ListField],
  templateUrl: './make-and-model.html',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MakeAndModel implements OnInit {
  private readonly api = inject(Api);
  private readonly leaving = inject(DestroyRef);
  protected readonly t = inject(Language).texts;

  /** Has its first values before this component is there. */
  readonly form = input.required<CarFields>();
  /** The car as it is stored, for its old texts. */
  readonly car = input<Car>();

  /** What the form holds of the two, so that the page follows it. */
  protected readonly values = signal({ make: '', makeKey: '', model: '', modelKey: '' });

  protected readonly makes = resource({
    loader: ({ abortSignal }) => answer(this.api.garage.GET('/garage/v1/makes', { signal: abortSignal })),
  });
  protected readonly models = resource({
    params: () => this.values().makeKey || undefined,
    loader: ({ params: makeKey, abortSignal }) =>
      answer(
        this.api.garage.GET('/garage/v1/makes/{makeKey}/models', {
          params: { path: { makeKey } },
          signal: abortSignal,
        }),
      ),
  });
  protected readonly makeList = computed(() => (this.makes.hasValue() ? this.makes.value().makes : undefined));
  protected readonly modelList = computed(() => (this.models.hasValue() ? this.models.value().models : undefined));

  protected readonly oldMake = computed(() => (this.car()?.makeKey ? '' : (this.car()?.make ?? '')));
  /** The service keeps an old model only as long as the make stays the same. */
  protected readonly oldModel = computed(() => {
    const { make = '', makeKey = '', model = '', modelKey } = this.car() ?? {};
    const now = this.values();
    const sameMake = makeKey ? now.makeKey === makeKey : !now.makeKey && now.make.trim() === make;
    return !modelKey && sameMake ? model : '';
  });
  protected readonly modelOff = computed(() => !this.values().makeKey && !this.oldModel());

  protected readonly makeWrong = computed(() => {
    const { make, makeKey } = this.values();
    return !makeKey && !!make.trim() && make.trim() !== this.oldMake();
  });
  protected readonly modelWrong = computed(() => {
    const { model, modelKey } = this.values();
    return !this.modelOff() && !modelKey && !!model.trim() && model.trim() !== this.oldModel();
  });
  /** What is wrong is told once the person left the field or pressed the button, and no more while they type. */
  protected readonly toldMake = signal(false);
  protected readonly toldModel = signal(false);

  /** The names in the report are as the person sees them, the sentence is for the people who read it. */
  protected readonly makeReport = computed(() =>
    reportOf(`The make${quoted(this.values().make.trim())} is missing in the list`),
  );
  protected readonly modelReport = computed(() => {
    const { make, model, modelKey } = this.values();
    return reportOf(`A model of ${make} is missing in the list:${quoted(modelKey ? '' : model.trim())}`);
  });

  private readonly makeField = viewChild.required<ListField>('makeField');
  private readonly modelField = viewChild.required<ListField>('modelField');
  /** The make whose model stands in the form: its key, or its old text. */
  private modelOf = '';
  /** What was chosen last. Typing the same name again finds it also when the list cannot be loaded. */
  private lastMake?: Entry;
  private lastModel?: Entry;

  constructor() {
    // A text typed while the list was still loading gets its meaning now, unless somebody is still typing
    effect(() => {
      if (this.makeList()) untracked(() => !this.makeField().hasFocus() && this.settleMake());
    });
    effect(() => {
      if (this.modelList()) untracked(() => !this.modelField().hasFocus() && this.settleModel());
    });
  }

  ngOnInit(): void {
    const form = this.form();
    const read = () => this.values.set(form.getRawValue());
    read();
    form.valueChanges.pipe(takeUntilDestroyed(this.leaving)).subscribe(read);
    this.modelOf = this.makeNow();
  }

  /** Before the form is sent: what stands in the fields gets its meaning, also without leaving them. */
  settle(): void {
    this.leaveMake();
    this.leaveModel();
  }

  /** The first field with a text that cannot be sent. */
  wrong(): ListField | undefined {
    if (this.makeWrong()) return this.makeField();
    return this.modelWrong() ? this.modelField() : undefined;
  }

  protected whyWrong(problem: unknown): string {
    return problem ? this.t().carForm.notLoaded : this.t().carForm.notChosen;
  }

  protected typeMake(make: string): void {
    const before = this.values();
    if (before.makeKey) this.lastMake = { key: before.makeKey, name: before.make, searchNames: [] };
    this.toldMake.set(false);
    this.form().patchValue({ make, makeKey: '' });
  }

  protected typeModel(model: string): void {
    const before = this.values();
    if (before.modelKey) this.lastModel = { key: before.modelKey, name: before.model, searchNames: [] };
    this.toldModel.set(false);
    this.form().patchValue({ model, modelKey: '' });
  }

  protected chooseMake({ key, name }: Entry): void {
    this.toldMake.set(false);
    this.form().patchValue({ make: name, makeKey: key });
    this.followMake();
  }

  protected chooseModel({ key, name }: Entry): void {
    this.toldModel.set(false);
    this.form().patchValue({ model: name, modelKey: key });
  }

  protected leaveMake(): void {
    this.settleMake();
    this.toldMake.set(true);
  }

  protected leaveModel(): void {
    this.settleModel();
    this.toldModel.set(true);
  }

  private settleMake(): void {
    const entry = this.makeWrong() ? this.meant(this.makeList(), this.values().make, this.lastMake) : undefined;
    if (entry) this.chooseMake(entry);
    else this.followMake();
  }

  private settleModel(): void {
    const entry = this.modelWrong() ? this.meant(this.modelList(), this.values().model, this.lastModel) : undefined;
    if (entry) this.chooseModel(entry);
  }

  private meant(list: Entry[] | undefined, text: string, last?: Entry): Entry | undefined {
    return meant(list ?? (last ? [last] : []), text);
  }

  private makeNow(): string {
    return this.values().makeKey || this.values().make.trim();
  }

  /** Another make empties the model. A make that is only half typed is none yet: it may become the same again. */
  private followMake(): void {
    // A kept form can have a model and no make: it was loaded again before the emptied make was left
    const fits = this.makeNow() === this.modelOf && !this.modelOff();
    if (this.makeWrong() || fits) return;
    this.modelOf = this.makeNow();
    this.lastModel = undefined;
    this.toldModel.set(false);
    if (this.values().model) this.form().patchValue({ model: '', modelKey: '' });
  }
}
