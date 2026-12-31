import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { oldCopies } from './repositories.mjs';

const root = mkdtempSync(join(tmpdir(), 'repositories-'));
after(() => rmSync(root, { recursive: true, force: true }));
function put(name, path, text) {
  mkdirSync(join(root, name, 'api-management', path), { recursive: true });
  writeFileSync(join(root, name, 'api-management', path, 'openapi.yaml'), text);
}

test('a copy that is older than its contract is found; line ends and missing services do not count', () => {
  put('orders', 'offered/orders-v1', 'new\n');
  put('orders', 'offered/orders-v2', 'same\n');
  put('orders', 'used/catalog-v1', 'nobody offers it here\n');
  put('web', 'used/orders-v1', 'old\n');
  put('web', 'used/orders-v2', 'same\r\n');
  const found = oldCopies(['orders', 'web', 'devtools'].map((name) => ({ name, folder: join(root, name) })));
  assert.deepEqual(found.map((f) => [f.name, f.contract, f.from.name]), [['web', 'orders-v1', 'orders']]);
});
