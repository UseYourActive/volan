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
