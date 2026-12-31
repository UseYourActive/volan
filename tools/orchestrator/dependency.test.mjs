import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkProofs, criteriaOf } from './criteria.mjs';
import { ideas, inert, reportBody } from './dependency-report.mjs';
import { between, compare, updates } from './patch-notes.mjs';

test('updates are found in single, property and grouped PRs', () => {
  assert.deepEqual(updates('chore(deps): bump org.jooq:jooq from 3.20.3 to 4.0.0', 'Bumps it.'),
    [{ name: 'org.jooq:jooq', from: '3.20.3', to: '4.0.0', home: 'jOOQ/jOOQ' }]);
  assert.deepEqual(updates('x', 'Updates `io.quarkus.platform:quarkus-bom` from 3.40.2 to 4.0.2.1\n').map((u) => [u.to, u.home]), [['4.0.2.1', 'quarkusio/quarkus']]);
  const table = '| Package | From | To |\n| --- | --- | --- |\n| [actions/checkout](https://github.com/actions/checkout) | `6.1.0` | `7.0.1` |\n| org.slf4j:slf4j-simple | `2.0.17` | `2.0.20` |\n\nUpdates `actions/checkout` from 6.1.0 to 7.0.1\n';
  assert.deepEqual(updates('x', table).map((u) => [u.name, u.home]), [['actions/checkout', 'actions/checkout'], ['org.slf4j:slf4j-simple', null]]);
});

test('every final release in between is used, and only of the right package', () => {
  const release = (tag_name, prerelease = false) => ({ tag_name, prerelease });
  const tags = (list, update) => between(list.map((x) => (typeof x === 'string' ? release(x) : x)), update).map((r) => r.tag_name);
  assert.ok(compare('3.10.0', '3.9.9') > 0 && compare('4.0.2.1', '4.0.2') > 0 && compare('v2.0', '2.0.0') === 0);
  assert.deepEqual(tags(['3.40.2', '3.41.0', '4.0.0.CR1', release('4.0.0', true), '4.0.1', '4.0.2.1', '4.1.0'], { name: 'q', from: '3.40.2', to: '4.0.2.1' }), ['4.0.2.1', '4.0.1', '3.41.0']);
  assert.deepEqual(tags(['v8.4.5', 'create-vite@8.4.4', 'plugin-react@6.4.0'], { name: 'vite', from: '8.4.2', to: '8.4.5' }), ['v8.4.5']);
  assert.deepEqual(tags(['plugin-react@6.4.0', 'plugin-rsc@6.4.0'], { name: '@vitejs/plugin-react', from: '6.3.1', to: '6.4.0' }), ['plugin-react@6.4.0']);
  assert.deepEqual(tags(['surefire-3.5.5'], { name: 'org.apache.maven.plugins:maven-surefire-plugin', from: '3.5.4', to: '3.7.0' }), ['surefire-3.5.5']);
});

const analysis = {
  verdict: 'needs-changes', title: 't', decision: 'Update now.',
  dependencies: [{
    name: 'lib', from: '1.0', to: '2.0', patchNotes: ['2.0: new API by @someone (#12)'], breaks: [], usedHere: '`@Inject` in A.java', changes: ['Rename x'],
    adopt: [{ what: 'fast mode', benefit: 'Quicker.', where: 'A.java', worthIt: true }, { what: 'other', benefit: 'Small.', where: 'B.java', worthIt: false }],
  }],
};

test('a ticket always has patch notes, what breaks, what changes, what to adopt and a decision', () => {
  const body = reportBody(analysis, 'Merge #29.');
  for (const part of ['## Decision: Update, with changes', '### Patch notes', '### What breaks\nNothing for this project.', '### What must change\nSee the acceptance criteria.', '## Acceptance criteria\n- [ ] Rename x\n- [ ] All checks are green with the new versions', '### What we could adopt\n- **fast mode** (worth doing)', '## Next\nMerge #29.']) {
    assert.ok(body.includes(part), part);
  }
});

test('a builder can prove what an update ticket asks for, also when it leaves the invisible sign out', () => {
  const [first] = analysis.dependencies;
  const wanted = criteriaOf(reportBody({ ...analysis, dependencies: [{ ...first, changes: ['Use `@New` from #12'] }] }, 'x'));
  assert.equal(wanted.length, 2);
  const proofs = wanted.map((c) => ({ criterion: c.replaceAll('\u200b', ''), proof: 'npm test' }));
  assert.equal(checkProofs(wanted, proofs).complete, true);
  assert.deepEqual(criteriaOf(reportBody({ ...analysis, verdict: 'safe', dependencies: [{ ...first, changes: [] }] }, 'x')), ['All checks are green with the new versions']);
  assert.deepEqual(criteriaOf(reportBody({ ...analysis, verdict: 'reject' }, 'x')), []);
});

test('upstream names and numbers notify nobody, while code stays as it is', () => {
  assert.equal(inert('by @someone in #12, `@Inject`'), 'by @\u200bsomeone in #\u200b12, `@Inject`');
  assert.equal(inert('[#5](https://example.org/#5)'), '[#\u200b5](https://example.org/#5)');
});

test('only features worth using become ideas, and a rejected update is not required for them', () => {
  assert.deepEqual(ideas(analysis, 58).map((x) => x.title), ['Use fast mode (lib 2.0)']);
  assert.match(ideas(analysis, 58)[0].body, /Depends on: #58/);
  assert.doesNotMatch(ideas({ ...analysis, verdict: 'reject' }, 58)[0].body, /Depends on/);
});

test('an update that has to wait tells the builder what to enter, and one that is only bad does not', () => {
  const hold = { name: 'Lib 2', dependency: 'org.lib:*', versions: '>=2', reason: 'Our framework needs version 1.', until: { release: { repository: 'o/framework', from: '4.0' } } };
  const body = reportBody({ ...analysis, verdict: 'reject', hold }, 'Not now.');
  const entry = JSON.parse(/```json\n([\s\S]+?)\n```/.exec(body)[1]);
  assert.deepEqual(entry, { ...hold, ticket: 0 });
  assert.match(body, /dependency-name: 'org\.lib:\*'\n {8}versions: \['>=2'\]/);
  assert.doesNotMatch(reportBody({ ...analysis, verdict: 'reject' }, 'x'), /Hold it back/);
  assert.doesNotMatch(reportBody({ ...analysis, hold }, 'x'), /Hold it back/, 'only a rejected update is held');
});
