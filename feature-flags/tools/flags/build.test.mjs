import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build, forService, problems, run } from './build.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const good = { purpose: 'New prices', ticket: 'shop-orders#12', kind: 'temporary', until: '2027-03-31', on: ['local'] };
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
function copy() {
  const dir = mkdtempSync(join(tmpdir(), 'flags-'));
  made.push(dir);
  for (const path of ['flags', 'overlays', 'docs', 'project.json']) cpSync(join(root, path), join(dir, path), { recursive: true });
  return dir;
}

test('the flags of this repository are complete and up to date', () => assert.deepEqual(run(root, { check: true }), []));

test('a complete flag has no problem, also after its end', () => {
  assert.deepEqual(problems({ 'new-prices': good }), []);
  assert.deepEqual(problems({ 'new-prices': { ...good, until: '2020-01-01' } }), []);
});

for (const [what, flag, text] of [
  ['no purpose', { ...good, purpose: ' ' }, /purpose/],
  ['no ticket', { ...good, ticket: 'later' }, /ticket/],
  ['an unknown kind', { ...good, kind: 'placeholder' }, /kind/],
  ['a temporary flag without an end', { ...good, until: undefined }, /until/],
  ['a day that does not exist', { ...good, until: '2027-02-31' }, /until/],
  ['a permanent flag with an end', { ...good, kind: 'permanent' }, /until/],
  ['an unknown environment', { ...good, on: ['production'] }, /no environment/],
  ['a misspelled field', { ...good, untill: 'x' }, /not known/],
]) {
  test(`refused: ${what}`, () => assert.match(problems({ 'new-prices': flag }).join('\n'), text));
}
test('refused: a name with capital letters', () => assert.match(problems({ NewPrices: good }).join(), /small letters/));

test('a flag is on only where it is named', () => {
  const variant = (e) => JSON.parse(forService({ 'new-prices': good }, e)).flags['new-prices'].defaultVariant;
  assert.equal(variant('local'), 'on');
  assert.equal(variant('prod'), 'off');
});

test('a service that is gone leaves no file', () => {
  const dir = copy();
  writeFileSync(join(dir, 'flags/invoices.json'), JSON.stringify({ 'new-prices': good }));
  assert.match(run(dir, { check: true }).join('\n'), /not up to date/);
  assert.deepEqual(run(dir), []);
  assert.match(readFileSync(join(dir, 'overlays/prod/kustomization.yaml'), 'utf8'), /invoices-flags/);
  rmSync(join(dir, 'flags/invoices.json'));
  assert.deepEqual(run(dir), []);
  assert.ok(!existsSync(join(dir, 'overlays/prod/invoices.json')));
  assert.deepEqual(run(dir, { check: true }), []);
});

test('unreadable flags are named with their file', () => {
  const dir = copy();
  writeFileSync(join(dir, 'flags/orders.json'), '{ "a": ');
  assert.match(run(dir).join('\n'), /flags\/orders\.json/);
});

test('a line in the list for people stays one line', () => {
  assert.match(build({ orders: { 'new-prices': { ...good, purpose: 'a | b\nc' } } }, 'shop')['docs/flags.md'], /a \\\| b c/);
});
