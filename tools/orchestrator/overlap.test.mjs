import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filesOfTicket, overlap } from './overlap.mjs';

const MAIN = 'https://github.com/o/r';
const ticket = (body, labels = []) => ({ body, labels });

test('a ticket names its files in links and backticks, but only in the sections about its work', () => {
  const body = `## Current state\n\`tools/old/a.mjs\` is slow.\n\n## Where to look\n- [a](${MAIN}/blob/main/tools/a.mjs)\n- [b](${MAIN}/tree/main/frontend/src/pages/)\n\n`
    + `## Alerts\n- \`tools/guard/check.mjs:43\` (high)\n\n## References\n- [c](${MAIN}/blob/main/docs/decisions/0001.md)`;
  assert.deepEqual(filesOfTicket(ticket(body)), ['tools/a.mjs', 'frontend/src/pages', 'tools/guard/check.mjs']);
  assert.deepEqual(filesOfTicket(ticket(body.replaceAll('\n', '\r\n'))).length, 3);
  assert.deepEqual(filesOfTicket(ticket(null)), []);
  assert.deepEqual(filesOfTicket(ticket(`## Where to look\n- [s](${MAIN}/blob/main/docs/requirements.md)`)), [], 'shared texts do not count');
});

test('a folder contains its files, similar names do not match', () => {
  assert.equal(overlap(['frontend/src/pages'], ['frontend/src/pages/A.tsx']), true);
  assert.equal(overlap(['frontend/src/pages/A.tsx'], ['frontend/src/pages']), true);
  assert.equal(overlap(['tools/a'], ['tools/ab.mjs']), false);
  assert.equal(overlap(['CHANGELOG.md'], ['CHANGELOG.md']), false);
});

test('the API contract and documents are shared, migrations and code are not', () => {
  const main = 'app/src/main';
  for (const shared of ['api-management/src/main/openapi/openapi.yaml', `${main}/resources/application.properties`, 'docs/architecture/flows.md', 'services/orders/docs/requirements.md', 'services/orders/README.md', 'web/agents/playbooks/page.md']) assert.equal(overlap([shared], [shared]), false, shared);
  assert.equal(overlap([`${main}/resources/db/migration`], [`${main}/resources/db/migration/V11__x.sql`]), true);
  assert.equal(overlap(['frontend/src/App.tsx'], ['frontend/src/App.tsx']), true);
});

test('the list of checks is shared, other workflows and the scripts of the checks are not', () => {
  for (const list of ['checks.yml', 'build.yml']) assert.equal(overlap([`.github/workflows/${list}`], [`.github/workflows/${list}`]), false);
  for (const own of ['.github/workflows/agent.yml', 'tools/ci/changes.mjs']) assert.equal(overlap([own], [own]), true, own);
});

