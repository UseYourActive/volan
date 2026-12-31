import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { once, textOf } from './cluster.mjs';

test('a key is made once and kept, and a missing file is no fault', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'cluster-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const path = join(folder, 'keys', 'one.pem');
  assert.equal(textOf(path), undefined);
  assert.equal(once(path, () => 'first'), 'first');
  assert.equal(once(path, () => assert.fail('made again')), 'first');
  assert.throws(() => textOf(folder)); // another fault is not hidden
});
