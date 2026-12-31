import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { settled, surroundings } from '../../testing/server';
import { SignIn } from '../core/sign-in/sign-in';
import { Language } from '../core/texts/language';
import { Draft, DraftNote } from './draft';

const KEPT = 'We kept what you typed. Check it and save.';

/** A form as a page has it, with a first value that is not empty. */
@Component({
  selector: 'app-example',
  imports: [DraftNote, ReactiveFormsModule],
  template: `
    <app-draft-note [draft]="draft" [form]="shown" (discarded)="discarded = discarded + 1" />
    <form #shown="ngForm" [formGroup]="form"></form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Example {
  readonly draft = new Draft('example');
  readonly form = inject(NonNullableFormBuilder).group({
    day: '2026-05-01',
    text: '',
    choice: new FormControl<string | null>(null),
  });
  discarded = 0;

  constructor() {
    this.draft.open(this.form);
  }
}

describe('Draft', () => {
  const PLACE = 'draft:anna:example';
  const FIRST = { day: '2026-05-01', text: '', choice: null };
  let drafts: string | null;

  /** Opens the form, as a page does after a new sign-in. */
  const open = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [surroundings] });
    TestBed.inject(Language).choose('en');
    vi.spyOn(TestBed.inject(SignIn), 'drafts').mockImplementation(() => drafts);
    const fixture = TestBed.createComponent(Example);
    fixture.autoDetectChanges();
    const { form, draft } = fixture.componentInstance;
    return { fixture, form, draft, page: fixture.nativeElement as HTMLElement };
  };
  const kept = () => {
    const text = sessionStorage.getItem(PLACE);
    return text === null ? null : (JSON.parse(text) as { values: unknown; key: string });
  };

  beforeEach(() => {
    sessionStorage.clear();
    drafts = 'draft:anna:';
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps every change at once and puts it back with its key, without counting that as a change', () => {
    const { form } = open();
    form.controls.text.setValue('a');
    const before = kept();
    form.controls.text.setValue('ab');
    const { key } = kept() ?? {};
    expect(kept()?.values).toEqual({ ...FIRST, text: 'ab' });
    expect(key).toBeTruthy();
    expect(key).not.toBe(before?.key);

    const again = open();
    expect(again.form.getRawValue()).toEqual({ ...FIRST, text: 'ab' });
    expect(again.page.querySelector('[role=status]')?.textContent.trim()).toBe(KEPT);
    expect(kept()?.key).toBe(key);
    expect(again.draft.keyFor('content')).toBe(key);
  });

  it('a change after that makes a new key, and the draft holds it', () => {
    open().form.controls.text.setValue('a');
    const old = kept()?.key;
    const { form, draft } = open();
    form.controls.choice.setValue('b');
    const { key } = kept() ?? {};
    expect(key).not.toBe(old);
    expect(draft.keyFor('content')).toBe(key);
  });

  it('gives one key for one content, also when a change was taken back after the sign-in ran out', () => {
    const first = open();
    first.form.controls.text.setValue('a');
    const key = first.draft.keyFor({ text: 'a' });
    expect(first.draft.keyFor({ text: 'a' })).toBe(key);

    const { form, draft } = open();
    form.controls.text.setValue('ab');
    form.controls.text.setValue('a');
    expect(kept()?.key).not.toBe(key);
    expect(draft.keyFor({ text: 'a' })).toBe(key);
    expect(kept()?.key).toBe(key);
    expect(draft.keyFor({ text: 'other' })).not.toBe(key);
  });

  it('keeps nothing while the form has only its first values', () => {
    const { form } = open();
    expect(sessionStorage).toHaveLength(0);
    form.controls.text.setValue('a');
    expect(sessionStorage).toHaveLength(1);
    form.controls.text.setValue('');
    expect(sessionStorage).toHaveLength(0);
    expect(open().page.textContent).not.toContain(KEPT);
  });

  it.each([
    ['no JSON', '{"values":'],
    ['nothing in it', 'null'],
    ['no values', { key: 'k' }],
    ['no key', { values: FIRST }],
    ['an empty key', { values: FIRST, key: '' }],
    ['a field too few', { values: { day: '', text: 'a' }, key: 'k' }],
    ['a field too many', { values: { ...FIRST, more: 'a' }, key: 'k' }],
    ['another field', { values: { day: '', text: 'a', other: null }, key: 'k' }],
    ['a number for a text', { values: { ...FIRST, text: 5 }, key: 'k' }],
    ['null for a text', { values: { ...FIRST, text: null }, key: 'k' }],
    ['a list for a choice', { values: { ...FIRST, choice: ['a'] }, key: 'k' }],
    ['a broken last sending', { values: { ...FIRST, text: 'a' }, key: 'k', sent: { content: 'a' } }],
  ])('deletes a draft that does not fit and opens the form empty: %s', (_, draft) => {
    const report = vi.spyOn(console, 'error');
    sessionStorage.setItem(PLACE, typeof draft === 'string' ? draft : JSON.stringify(draft));
    const { form, page } = open();
    expect(form.getRawValue()).toEqual(FIRST);
    expect(page.textContent).not.toContain(KEPT);
    expect(sessionStorage).toHaveLength(0);
    expect(report).not.toHaveBeenCalled();
  });

  it('works as without drafts when the storage refuses, and leaves no old draft there', () => {
    const report = vi.spyOn(console, 'error');
    const { form, draft } = open();
    form.controls.text.setValue('a');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    form.controls.text.setValue('ab');
    expect(form.controls.text.value).toBe('ab');
    expect(draft.keyFor('content')).toBeTruthy();
    expect(sessionStorage).toHaveLength(0);
    expect(report).not.toHaveBeenCalled();
  });

  it('is not shown to another person', () => {
    open().form.controls.text.setValue('a');
    drafts = 'draft:ben:';
    const { form, page } = open();
    expect(form.getRawValue()).toEqual(FIRST);
    expect(page.textContent).not.toContain(KEPT);
  });

  it.each([null, 'draft:ben:'])('keeps nothing more after signing out or for the next person: %s', (next) => {
    const { form } = open();
    drafts = next;
    form.controls.text.setValue('a');
    expect(sessionStorage).toHaveLength(0);
  });

  it('is gone when it is saved, also when somebody goes on typing', () => {
    const { form, draft } = open();
    form.controls.text.setValue('a');
    draft.forget();
    expect(sessionStorage).toHaveLength(0);
    form.controls.text.setValue('ab');
    expect(sessionStorage).toHaveLength(0);
  });

  describe('is discarded', () => {
    const ask = async () => {
      const first = open();
      first.form.controls.text.setValue('a');
      const old = first.draft.keyFor({ text: 'a' });
      const shown = open();
      shown.page.querySelector('button')?.click();
      const dialog = await TestbedHarnessEnvironment.documentRootLoader(shown.fixture).getHarness(MatDialogHarness);
      expect(await dialog.getTitleText()).toBe('Discard what you typed?');
      return { ...shown, dialog, old };
    };

    it('not without a yes', async () => {
      const { fixture, form, page, dialog } = await ask();
      await dialog.close(); // with Escape
      await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
      await settled(fixture);
      expect(form.controls.text.value).toBe('a');
      expect(page.textContent).toContain(KEPT);
      expect(kept()).not.toBeNull();
      expect(fixture.componentInstance.discarded).toBe(0);
    });

    it('after a yes: the first values, a new key, and no draft', async () => {
      const { fixture, form, draft, page, old } = await ask();
      const buttons = [...document.querySelectorAll<HTMLElement>('mat-dialog-container button')];
      buttons.find((b) => b.textContent.trim() === 'Discard what you typed')?.click();
      await vi.waitFor(() => expect(form.controls.text.value).toBe(''));
      await settled(fixture);
      expect(form.getRawValue()).toEqual(FIRST);
      expect(sessionStorage).toHaveLength(0);
      expect(page.querySelector('[role=status]')?.textContent.trim()).toBe('What you typed was discarded.');
      expect(page.querySelector('button')).toBeNull();
      expect(fixture.componentInstance.discarded).toBe(1);
      expect(draft.keyFor({ text: 'a' })).not.toBe(old);
    });
  });
});
