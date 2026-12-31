import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plan } from './long-term.mjs';

const NOW = Date.parse('2027-12-01T00:00:00Z');
const JAVA = [
  { name: '29', isLts: true, releaseDate: '2027-09-21', ltsFrom: null, eolFrom: '2032-09-30' },
  { name: '28', isLts: false, releaseDate: '2027-03-23', ltsFrom: null, eolFrom: '2027-09-21' },
  { name: '25', isLts: true, releaseDate: '2025-09-16', ltsFrom: null, eolFrom: '2031-09-30' },
];
const java = (used, extra = {}) => plan({ now: NOW, name: 'Java', used, releases: JAVA, ...extra });

test('a new long-term version becomes one idea that names every repository', () => {
  const idea = java([{ repo: 'shop-commons', version: '25' }, { repo: 'shop-web', version: '29' }]);
  assert.equal(idea.title, 'Move to Java 29');
  assert.deepEqual(idea.labels, ['idea', 'P2']);
  assert.match(idea.body, /- shop-commons: 25\n- shop-web: 29/);
  assert.match(idea.body, /Support of Java 25 ends on 2031-09-30/);
  assert.equal(java([{ repo: 'a', version: '25' }], { ideas: [idea.body] }), null, 'only once');
});

test('nothing to do on the newest one, without a use, or while it is too new for the libraries', () => {
  assert.equal(java([{ repo: 'a', version: '29' }]), null);
  assert.equal(java([]), null);
  assert.equal(java([{ repo: 'a', version: '25' }], { now: Date.parse('2027-10-01T00:00:00Z') }), null);
});

test('a version of the long-term line counts as that line, and a newer one is not behind', () => {
  const releases = [{ name: '3.40', isLts: true, releaseDate: '2027-01-01', ltsFrom: null, eolFrom: '2028-01-01' }];
  assert.equal(plan({ now: NOW, name: 'Quarkus', used: [{ repo: 'a', version: '3.40.2' }], releases }), null);
  assert.equal(plan({ now: NOW, name: 'Quarkus', used: [{ repo: 'a', version: '4.0.1' }], releases }), null);
  assert.ok(plan({ now: NOW, name: 'Quarkus', used: [{ repo: 'a', version: '3.4.1' }], releases }));
});

test('it is urgent when the support of our version ends soon, and Angular has no long-term versions', () => {
  const releases = [{ name: '24', isLts: false, releaseDate: '2027-06-01', eolFrom: '2028-12-01' }, { name: '22', isLts: false, releaseDate: '2026-06-03', eolFrom: '2027-12-20' }];
  const used = [{ repo: 'shop-web', version: '22.1.0' }];
  assert.deepEqual(plan({ now: NOW, name: 'Angular', used, releases, everyVersion: true }).labels, ['idea', 'P1']);
  assert.equal(plan({ now: NOW, name: 'Angular', used, releases }), null);
});
