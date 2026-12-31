import assert from 'node:assert/strict';
import { test } from 'node:test';
import { report } from './checks-watch.mjs';

const run = (id, name, conclusion) => ({ id, name, conclusion, status: conclusion ? 'completed' : 'in_progress', html_url: `https://example.org/${id}` });

test('the agent sees what failed, what still runs, and only the newest run of a check', () => {
  const { text, running } = report('abcdef123', [run(1, 'backend', 'failure'), run(2, 'docs', 'failure'), run(3, 'docs', 'success'), run(4, 'mutation', null), run(5, 'ci-ok', null)]);
  assert.equal(running, true);
  assert.match(text, /## Failed\n- backend: https:\/\/example\.org\/1\n## Still running\n- mutation\n## Passed\ndocs/);
});

test('nothing runs any more when only the sum of the checks is missing', () => {
  assert.equal(report('abcdef123', [run(1, 'backend', 'failure'), run(5, 'ci-ok', null)]).running, false);
});

