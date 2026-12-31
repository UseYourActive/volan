import assert from 'node:assert/strict';
import { test } from 'node:test';
import { networkIsChanging, untilNetworkIsCalm } from '../../localdeployment/local.mjs';

const LO = '00000000000000000000000000000001 01 80 10 80       lo\n';
const container = (flags) => `${LO}fe800000000000000000000000000001 0b 40 20 ${flags} veth0000001\n`;

test('an address that Linux still checks means that the network changes', () => {
  assert.equal(networkIsChanging(container('c0')), true);
  assert.equal(networkIsChanging(container('80')), false);
  assert.equal(networkIsChanging(''), false);
});

test('an address that somebody else has is not waited for', () => {
  assert.equal(networkIsChanging(container('c8')), false);
});

test('it waits until the address of the container is there', async () => {
  const answers = [container('c0'), container('c0'), container('80')];
  assert.equal(await untilNetworkIsCalm({ read: () => answers.shift(), pause: 1 }), true);
  assert.equal(answers.length, 0);
});

test('it gives up after a limit, and does not wait where the file is missing', async () => {
  let asked = 0;
  assert.equal(await untilNetworkIsCalm({ read: () => { asked++; return container('c0'); }, pause: 1, tries: 3 }), false);
  assert.equal(asked, 3);
  assert.equal(await untilNetworkIsCalm({ read: () => { throw new Error('ENOENT'); } }), true);
});
