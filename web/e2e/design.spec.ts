import { spawnSync } from 'node:child_process';
import { expect } from '@playwright/test';
import { detect, measure, test } from './design';

/** The faults that refuse a pull request, and where each of them is planted. */
const PLANTED = {
  'low-contrast': '#planted-pale',
  'tiny-text': '#planted-tiny',
  'undersized-ui-text': '#planted-button',
  'nested-cards': '#planted-inner',
  'line-length': '#planted-long',
};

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

  const folder = info.outputPath('measured');
  await measure(page, devtools, info, 'planted', folder);
  const env = { ...process.env, GITHUB_STEP_SUMMARY: '' }; // planted faults do not belong into the summary of the job
  const report = spawnSync(process.execPath, ['tools/design/report.mjs', folder, info.outputPath('design.md')], {
    env,
    encoding: 'utf8',
  });
  expect(report.status).toBe(1);
  for (const [rule, place] of Object.entries(PLANTED)) {
    const line = report.stderr.split('\n').find((l) => l.includes(`${rule} blocks: `) && l.includes(place)) ?? '';
    for (const scheme of ['light', 'dark'])
      expect(line, `${rule}\n${report.stderr}`).toContain(`${info.project.name}, ${scheme}`);
  }
});
