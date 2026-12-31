import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gone, newest, reopenText } from './held-updates.mjs';

const NOW = Date.parse('2027-02-01T00:00:00Z');
const release = { repository: 'o/framework', from: '4.0', file: 'pom.xml', contains: '<java>25<', without: 'preview' };
const at = (releases, until = { release }) => gone(until, { now: NOW, releases });

test('a hold ends at its date', () => {
  assert.equal(gone({ date: '2027-02-02' }, { now: NOW }), null);
  assert.equal(gone({ date: '2027-02-01' }, { now: NOW }).key, '2027-02-01');
});

test('a hold ends with a release that is new enough and whose file says what we wait for', () => {
  assert.equal(at([{ version: '3.9', text: '<java>25<' }]), null, 'too old');
  assert.equal(at([{ version: '4.1', text: '<java>21<' }]), null, 'not what we wait for');
  assert.equal(at([{ version: '4.1', text: '<java>25< preview' }]), null);
  assert.equal(at([{ version: '4.1', text: null }]), null, 'a file that moved gives no answer instead of a wrong one');
  assert.match(at([{ version: '4.1', text: '<java>25<' }]).text, /o\/framework 4\.1 is there, and its `pom\.xml` contains/);
  assert.equal(at([{ version: '4.0.1', text: null }], { release: { repository: 'o/framework', from: '4.0' } }).key, '4.0.1');
});

test('of every major version only the newest final release is looked at', () => {
  assert.deepEqual(newest(['v3.9.9', '4.0.0', '4.10.1', '4.9.0', '5.0.0.CR1', 'lib-5.0.0', 'nightly'], '4.0').map((v) => v.tag), ['lib-5.0.0', '4.10.1']);
});

test('the comment names the reason, what to do and the other holds', () => {
  const text = reopenText({ name: 'Lib 2', reason: 'Needs Java 25.' }, { key: '4.1', text: 'x' }, [{ ticket: 9, name: 'Other', reason: 'y' }]);
  for (const part of ['<!-- held-update -->', '(4.1)', 'Needs Java 25.', '#9 Other: y', 'agents/held-updates.json']) assert.ok(text.includes(part), part);
  assert.doesNotMatch(reopenText({ name: 'a', reason: 'b' }, { key: 'c', text: 'd' }, []), /together/);
});
