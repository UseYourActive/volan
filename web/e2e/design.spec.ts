import { spawnSync } from 'node:child_process';
import { expect, type TestInfo } from '@playwright/test';
import { detect, measure, test } from './design';
import { overlooked } from './overlooked';

/** The faults that refuse a pull request, and where each of them is planted. */
const PLANTED = {
  'low-contrast': '#planted-pale',
  'tiny-text': '#planted-tiny',
  'undersized-ui-text': '#planted-button',
  'nested-cards': '#planted-inner',
  'line-length': '#planted-long',
};

/** What the report says about the pages measured into this folder. */
const judged = (folder: string, info: TestInfo) =>
  spawnSync(process.execPath, ['tools/design/report.mjs', folder, info.outputPath('design.md')], {
    env: { ...process.env, GITHUB_STEP_SUMMARY: '' }, // planted faults do not belong into the summary of the job
    encoding: 'utf8',
  });

// Without this test a detector that finds nothing any more would look like a client without faults
test('the detector finds planted faults on our own page, and the report refuses it', async ({
  page,
  devtools,
}, info) => {
  test.slow();
  await page.goto('/app/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect((await detect(page, devtools)).map((f) => f.antipattern)).not.toEqual(
    expect.arrayContaining([expect.stringMatching(new RegExp(`^(${Object.keys(PLANTED).join('|')})$`))]),
  );

  await page.evaluate(() => {
    const plant = (parent: Element, tag: string, id: string, css: string, text = '') => {
      const element = document.createElement(tag);
      element.id = `planted-${id}`;
      element.style.cssText = css; // allowed by our policy, a style attribute is not
      element.textContent = text;
      parent.append(element);
      return element;
    };
    const card = 'padding:16px;background:#ffffff;border:1px solid #888888;border-radius:8px;color:#222222;';
    const main = document.querySelector('main')!;
    const box = plant(main, 'div', 'box', 'background:#ffffff;color:#222222;padding:16px');
    plant(box, 'p', 'pale', 'color:#cccccc;font-size:16px', 'Pale text on white, which nobody can read outside.');
    plant(box, 'p', 'tiny', 'font-size:10px', 'Text that is much too small to be read on a phone in the sun.');
    plant(box, 'button', 'button', 'font-size:9px', 'Archive the car');
    const outer = plant(box, 'section', 'outer', card);
    plant(outer, 'h2', 'outer-title', 'font-size:18px', 'Insurance');
    const inner = plant(outer, 'div', 'inner', card);
    plant(inner, 'h3', 'inner-title', 'font-size:16px', 'This year');
    plant(inner, 'p', 'inner-text', 'font-size:16px', 'A frame inside a frame for one and the same thing.');
    const long = 'The eye loses the start of the next line when a line of text goes on and on like this one does. ';
    plant(box, 'p', 'long', 'width:1000px;font-size:14px', long.repeat(6));
  });

  // The detector itself, without what e2e/overlooked.ts adds
  const found = await detect(page, devtools);
  for (const [antipattern, selector] of Object.entries(PLANTED))
    expect(found).toContainEqual(expect.objectContaining({ antipattern, selector: expect.stringContaining(selector) }));

  const folder = info.outputPath('measured');
  await measure(page, devtools, info, 'planted', folder);
  const report = judged(folder, info);
  expect(report.status).toBe(1);
  for (const [rule, place] of Object.entries(PLANTED)) {
    const line = report.stderr.split('\n').find((l) => l.includes(`${rule} blocks: `) && l.includes(place)) ?? '';
    for (const scheme of ['light', 'dark'])
      expect(line, `${rule}\n${report.stderr}`).toContain(`${info.project.name}, ${scheme}`);
  }
});

// The detector skips each of these, whatever its options say
for (const [name, value] of [
  ['data-impeccable-ignore', ''],
  ['data-impeccable-ignore', 'tiny-text'],
  ['class', 'impeccable-label'],
  ['id', 'impeccable-live-text'],
] as const) {
  test(`the report refuses a fault that hides itself with ${name}="${value}"`, async ({ page, devtools }, info) => {
    await page.goto('/app/');
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await page.evaluate(
      ([attribute, text]) => {
        const hidden = document.createElement('p');
        hidden.setAttribute(attribute, text);
        hidden.style.fontSize = '10px';
        hidden.textContent = 'Text that is much too small to be read on a phone in the sun.';
        document.querySelector('main')!.append(hidden);
      },
      [name, value] as const,
    );

    // So the detector does not see it, and the report has to name the mark
    expect((await detect(page, devtools)).map((f) => f.antipattern)).not.toContain('tiny-text');
    const folder = info.outputPath('measured');
    await measure(page, devtools, info, 'hidden', folder);
    const report = judged(folder, info);
    expect(report.status).toBe(1);
    const refused = report.stderr.split('\n').find((line) => line.includes('hides itself from the detector')) ?? '';
    expect(refused).toContain(`<p ${name}="${value}"`);
    for (const scheme of ['light', 'dark']) expect(refused).toContain(`hidden (${info.project.name}, ${scheme})`);
  });
}

const PALE = 'color:#bbbbbb;background:#ffffff;font-size:16px';
const SENTENCE = 'Text that is much too small to be read on a phone in the sun.';
const LONG = 'The eye loses the start of the next line when a line of text goes on and on like this one does. '.repeat(
  6,
);

// The detector passes over these because of a name, a role or the kind of element; e2e/overlooked.ts has to find them
const OVERLOOKED: {
  what: string;
  rule: string;
  wrapper: Record<string, string>;
  css?: string;
  text?: string;
  tag?: string;
  attributes?: Record<string, string>;
  cards?: [outer: string, inner: string];
}[] = [
  {
    what: 'small text named paper-preview',
    rule: 'tiny-text',
    wrapper: { class: 'paper-preview' },
    css: 'font-size:10px',
    text: SENTENCE,
  },
  {
    what: 'small text named postcode',
    rule: 'tiny-text',
    wrapper: { class: 'postcode' },
    css: 'font-size:8px',
    text: SENTENCE,
  },
  {
    what: 'text of 11 px named label',
    rule: 'tiny-text',
    wrapper: { class: 'label' },
    css: 'font-size:11px',
    text: SENTENCE,
  },
  {
    what: 'small text hidden from screen readers',
    rule: 'tiny-text',
    wrapper: { 'aria-hidden': 'true' },
    css: 'font-size:10px',
    text: SENTENCE,
  },
  {
    what: 'a small word named car-code',
    rule: 'undersized-ui-text',
    wrapper: { class: 'car-code' },
    css: 'font-size:10px',
    text: 'Two words',
  },
  {
    what: 'long lines named legal',
    rule: 'line-length',
    wrapper: { class: 'legal' },
    css: 'width:1000px;font-size:14px',
    text: LONG,
  },
  {
    what: 'a card in a card in a dialog',
    rule: 'nested-cards',
    wrapper: { role: 'dialog', 'aria-modal': 'true' },
    cards: ['section', 'div'],
  },
  { what: 'a link that is a card in a card', rule: 'nested-cards', wrapper: {}, cards: ['section', 'a'] },
  { what: 'a button that is a card in a card', rule: 'nested-cards', wrapper: {}, cards: ['section', 'button'] },
  { what: 'a card in a link that is a card', rule: 'nested-cards', wrapper: {}, cards: ['a', 'div'] },
  {
    what: 'pale text named visually-hidden-x',
    rule: 'low-contrast',
    wrapper: { class: 'visually-hidden-x' },
    css: 'color:#bbbbbb;font-size:16px', // on the white of its parent: with its own the detector sees it
    tag: 'span',
    text: 'Two words',
  },
  {
    what: 'the pale value of a form field',
    rule: 'low-contrast',
    wrapper: {},
    css: PALE,
    tag: 'input',
    attributes: { value: 'Family car', 'aria-label': 'Name' },
  },
  {
    what: 'the pale value of a large form field',
    rule: 'low-contrast',
    wrapper: {},
    css: PALE,
    tag: 'textarea',
    attributes: { 'aria-label': 'Note' },
    text: 'Paid in two parts',
  },
  {
    what: 'the pale choice of a list',
    rule: 'low-contrast',
    wrapper: {},
    css: PALE,
    tag: 'select',
    attributes: { 'aria-label': 'Fuel' },
    text: 'Diesel',
  },
];
for (const { what, rule, wrapper, css = '', text = '', tag = 'p', attributes = {}, cards } of OVERLOOKED) {
  test(`the report refuses what the detector passes over: ${what}`, async ({ page, devtools }, info) => {
    await page.goto('/app/');
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await page.evaluate(
      ({ around: outside, style, words, name, own, nested }) => {
        const add = (parent: Element, tag: string, id: string, look: string, content = '') => {
          const element = document.createElement(tag);
          element.id = `planted-${id}`;
          element.style.cssText = look;
          element.textContent = content;
          parent.append(element);
          return element;
        };
        const around = add(document.querySelector('main')!, 'div', 'around', 'background:#ffffff;color:#222222');
        for (const [key, value] of Object.entries(outside)) around.setAttribute(key, value);
        if (!nested) {
          const fault = add(around, name, 'fault', style, name === 'p' || name === 'span' ? words : '');
          for (const [key, value] of Object.entries(own)) fault.setAttribute(key, value);
          if (fault instanceof HTMLSelectElement) fault.add(new Option(words));
          if (fault instanceof HTMLTextAreaElement) fault.value = words; // as Angular writes it
          return;
        }
        const card =
          'display:block;padding:16px;border:1px solid #888888;border-radius:8px;color:#222222;background:none';
        const outer = add(around, nested[0], 'outer', card);
        add(outer, 'h2', 'outer-title', 'font-size:18px', 'Insurance');
        const inner = add(outer, nested[1], 'fault', card);
        add(inner, 'p', 'inner-text', 'font-size:16px', 'A frame inside a frame for one and the same thing.');
      },
      { around: wrapper, style: css, words: text, name: tag, own: attributes, nested: cards },
    );

    // When this fails, a newer detector has learned to see it
    expect((await detect(page, devtools)).map((f) => f.antipattern)).not.toContain(rule);
    const folder = info.outputPath('measured');
    await measure(page, devtools, info, 'overlooked', folder);
    const report = judged(folder, info);
    expect(report.status).toBe(1);
    const refused = report.stderr
      .split('\n')
      .find((l) => l.includes(`${rule} blocks: `) && l.includes('#planted-fault'));
    for (const scheme of ['light', 'dark'])
      expect(refused, report.stderr).toContain(`overlooked (${info.project.name}, ${scheme})`);
  });
}

// What has a frame inside a card and is right there
test('controls in a card are no cards, and what is switched off may be pale', async ({ page, devtools }) => {
  await page.goto('/app/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.evaluate((pale) => {
    const add = (parent: Element, tag: string, look: string, content = '') => {
      const element = document.createElement(tag);
      element.style.cssText = look;
      element.textContent = content;
      parent.append(element);
      return element;
    };
    const frame = 'padding:16px;border:1px solid #888888;border-radius:8px;color:#222222;background:#ffffff;';
    const card = add(document.querySelector('main')!, 'section', frame);
    add(card, 'h2', 'font-size:18px', 'Insurance');
    add(card, 'a', `${frame}display:block;width:200px`, 'Renew the insurance');
    const button = add(card, 'button', `${frame}display:flex;gap:8px;width:200px`);
    add(button, 'span', '', 'Papers');
    add(button, 'span', '', '3');
    add(card, 'button', frame + pale, 'Archive the car').setAttribute('disabled', '');
    add(card, 'input', frame).setAttribute('value', 'Family car');
    // As Angular Material hides the example of an empty field while its label stands in the same place
    const empty = add(card, 'input', frame);
    empty.id = 'planted-empty';
    empty.setAttribute('placeholder', 'TEST 001');
    const hidden = new CSSStyleSheet();
    hidden.replaceSync('#planted-empty::placeholder { color: transparent }');
    document.adoptedStyleSheets.push(hidden);
  }, PALE);
  const found = [...(await detect(page, devtools)), ...(await overlooked(page, []))].map((f) => f.antipattern);
  expect(found).not.toContain('nested-cards');
  expect(found).not.toContain('low-contrast');
});
