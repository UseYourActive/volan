import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressOf, argumentsOf, invitations } from './invite.mjs';

test('an address has one spelling', () => {
  for (const typed of ['Anna@Example.com', 'anna@example.com', ' ANNA@EXAMPLE.COM ']) assert.equal(addressOf(typed), 'anna@example.com');
  assert.equal(addressOf('anna+cars.o\'neill@mail.example.com'), 'anna+cars.o\'neill@mail.example.com');
});

test('what is no address is refused, and not repeated', () => {
  for (const typed of ['', 'anna', 'anna@', '@example.com', 'anna@example', 'a b@example.com', 'anna@example.com,ben@example.com', 'anna@@example.com', '<anna@example.com>', 'anna@-example.com', `${'a'.repeat(65)}@example.com`, 'анна@example.com']) {
    assert.throws(() => addressOf(typed), (error) => error.message === 'This is not an address like name@example.com', typed);
  }
});

test('the arguments are one command and what it needs', () => {
  assert.deepEqual(argumentsOf(['add', 'Anna@Example.com']), { command: 'add', address: 'anna@example.com' });
  assert.deepEqual(argumentsOf(['remove', 'anna@example.com']), { command: 'remove', address: 'anna@example.com' });
  assert.deepEqual(argumentsOf(['list']), { command: 'list' });
  for (const wrong of [[], ['add'], ['remove'], ['list', 'x'], ['add', 'a@example.com', 'b@example.com'], ['constructor'], ['--help']]) assert.throws(() => argumentsOf(wrong), /^Error: Usage/);
});

/** Plays Keycloak: answers in turn, and remembers what was asked. */
function keycloak(...answers) {
  const asked = [];
  const ask = async (url, { method, body }) => {
    if (url.endsWith('/token')) return { status: 200, text: async () => '{"access_token":"t"}' };
    asked.push(`${method} ${url.replace('http://k/admin/realms/volan/users', '')}`);
    const [status, value] = answers.shift();
    return { status, text: async () => (value === undefined ? '' : JSON.stringify(value)), body };
  };
  return { asked, people: invitations({ at: 'http://k', secret: 's', ask }) };
}
const anna = { id: '1', username: 'anna@example.com', enabled: true };

test('SIG001 an invitation makes one person with the role member', async () => {
  const { asked, people } = keycloak([200, []], [200, []], [201], [200, [anna]], [200, [{ id: 'r', name: 'member' }]], [204]);
  assert.equal(await people.add('anna@example.com'), 'Invited.');
  assert.deepEqual(asked.filter((a) => !a.startsWith('GET')), ['POST ', 'POST /1/role-mappings/realm']);
});

test('an invitation that is there changes nothing, and one that broke off is finished', async () => {
  const there = keycloak([200, [anna]], [200, []]);
  assert.equal(await there.people.add('anna@example.com'), 'Was invited already.');
  assert.ok(there.asked.every((a) => a.startsWith('GET')));
  const half = keycloak([200, [anna]], [200, [{ name: 'member' }]], [204]);
  await half.people.add('anna@example.com');
  assert.equal(half.asked.at(-1), 'POST /1/role-mappings/realm');
});

test('taking back blocks first and then ends the sessions', async () => {
  const { asked, people } = keycloak([200, [anna]], [204], [204], [200, [{ identityProvider: 'google' }]]);
  await people.remove('anna@example.com');
  assert.deepEqual(asked.slice(1), ['PUT /1', 'POST /1/logout', 'GET /1/federated-identity']); // and the person stays, because of the cars
  await assert.rejects(keycloak([200, []], [200, []]).people.remove('anna@example.com'), /Nobody/);
});

test('somebody who never signed in is not kept', async () => {
  const { asked, people } = keycloak([200, [anna]], [204], [204], [200, []], [204]);
  await people.remove('anna@example.com');
  assert.equal(asked.at(-1), 'DELETE /1');
});

test('an error of the sign-in is told without its text, which can contain the address', async () => {
  const { people } = keycloak([200, []], [200, []], [500, { errorMessage: 'anna@example.com' }]);
  await assert.rejects(people.add('anna@example.com'), (error) => /500/.test(error.message) && !error.message.includes('anna'));
});

test('the list has everybody who is invited, also behind the first page', async () => {
  const page = Array.from({ length: 100 }, (_, i) => ({ username: `p${i}@example.com`, enabled: i > 0 }));
  const { people } = keycloak([200, page], [200, [anna]]);
  const all = await people.list();
  assert.equal(all.length, 100);
  assert.ok(all.includes('anna@example.com') && !all.includes('p0@example.com'));
});
