import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { coloursIn, LIST, listOf } from './theme.mjs';

test('each role has a light and a dark colour, sorted by name; what is no colour stays out', () => {
  const css = '--mat-sys-surface: light-dark(#ffffff, #000000);--mat-sys-body-large-size: 1rem;--mat-sys-on-surface: light-dark(#111111, #eeeeee);';
  assert.deepEqual(Object.entries(coloursIn(css)), [
    ['on-surface', { light: '#111111', dark: '#eeeeee' }], ['surface', { light: '#ffffff', dark: '#000000' }]]);
});

test('a theme written in another way is not an empty list', () => {
  assert.throws(() => coloursIn('--mat-sys-primary: #006a6a;'), /No colour found/);
});

test('the list that the Android app reads is the theme of today', () => {
  assert.equal(readFileSync(LIST, 'utf8').replaceAll('\r\n', '\n'), listOf(process.cwd()));
});

/** The rows of the table "Values" of the look the owner chose, and the roles that carry them. */
const ROLES = {
  Ground: ['surface', 'background'],
  'A little apart from the ground': ['surface-container', 'surface-container-high'],
  Text: ['on-surface', 'on-background'],
  'Text that helps': ['on-surface-variant'],
  'Line that only separates': ['outline-variant'],
  'Border of a field': ['outline'],
  Accent: ['primary'],
};

test('every value of the look is in the theme, light and dark', () => {
  const page = readFileSync('../docs/design/README.md', 'utf8');
  const rows = [...page.matchAll(/^\| ([^|]+) \| `(#[0-9A-F]{6})` \| `(#[0-9A-F]{6})` \|$/gm)];
  assert.deepEqual(rows.map(([, name]) => name), Object.keys(ROLES));
  const theme = JSON.parse(listOf(process.cwd()));
  for (const [, name, light, dark] of rows) {
    for (const role of ROLES[name]) assert.deepEqual(theme[role], { light: light.toLowerCase(), dark: dark.toLowerCase() }, `${name}: ${role}`);
  }
});

/** https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio */
function contrast(a, b) {
  const luminance = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    .reduce((sum, part, i) => sum + part * [0.2126, 0.7152, 0.0722][i], 0);
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

test('text has 4.5:1 on what it stands on; the large number and the border of a field have 3:1', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  const theme = JSON.parse(listOf(process.cwd()));
  const pairs = [
    ...['surface', 'surface-container'].flatMap((ground) => [
      ['on-surface', ground, 4.5], ['on-surface-variant', ground, 4.5], ['error', ground, 4.5], ['outline', ground, 3], ['primary', ground, 3]]),
    ['on-primary', 'primary', 4.5], ['on-secondary-container', 'secondary-container', 4.5], ['on-error-container', 'error-container', 4.5]];
  for (const [front, back, least] of pairs) {
    for (const mode of ['light', 'dark']) {
      const found = contrast(theme[front][mode], theme[back][mode]);
      assert.ok(found >= least, `${mode}: ${front} on ${back} has ${found.toFixed(2)}:1 instead of ${least}:1`);
    }
  }
});
