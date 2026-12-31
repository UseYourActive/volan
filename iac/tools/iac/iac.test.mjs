import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { problems, run } from './check.mjs';
import { message, TICKET } from './cloud.mjs';
import { changes, fingerprint, summary } from './plan.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const good = readFileSync(`${root}environments/test/messaging/main.tf`, 'utf8').replaceAll('\r\n', '\n');
const local = readFileSync(`${root}environments/local/messaging/main.tf`, 'utf8').replaceAll('\r\n', '\n');

test('the states of this repository do not mix', () => assert.deepEqual(run(root).found, []));

for (const [what, text, expected] of [
  ['a folder copied to production', good, /not the one of prod[\s\S]*names the environment test/],
  ['a state with the name of another module', good.replace('"messaging.tfstate"', '"foundation.tfstate"'), /must be messaging\.tfstate/],
  ['no lock', good.replace('use_lockfile = true', 'use_lockfile = false'), /use_lockfile/],
  ['no state in the cloud', good.replace('backend "s3"', 'backend "local"'), /needs a state/],
  ['reading the state of production', `${good}data "terraform_remote_state" "x" {\n  config = {\n    bucket = "shop-prod-terraform-state"\n  }\n}\n`, /reads the state in shop-prod/],
  ['a resource outside of a module', `${good}\nresource "aws_sqs_queue" "x" {}\n`, /belong into modules/],
]) {
  test(`refused: ${what}`, () => assert.match(problems(what.includes('copied') ? 'prod/messaging' : 'test/messaging', text).join('\n'), expected));
}
test('refused: a local environment that would reach the real cloud', () => {
  assert.deepEqual(problems('local/messaging', local), []);
  assert.match(problems('local/messaging', local.replace('endpoints {', 'nothing {')).join(), /real cloud/);
});

const change = (address, actions, after = {}, replace) => ({ address, change: { actions, after, replace_paths: replace } });
const plan = { resource_changes: [
  change('aws_a.new', ['create']), change('aws_b.same', ['no-op']), change('aws_c.gone', ['delete'], null),
  change('aws_d.db', ['delete', 'create'], {}, [['engine']]), change('aws_e.read', ['read']),
] };

test('what is deleted stands first and is not to be missed', () => {
  assert.deepEqual(changes(plan).map((c) => c.what), ['deletes', 'replaces', 'creates']);
  const text = summary('test/x', plan);
  assert.match(text, /deletes 1, replaces 1, creates 1/);
  assert.match(text, /CAUTION[\s\S]*2 things are deleted/);
  assert.match(text, /because of engine/);
  assert.doesNotMatch(text, /aws_b|aws_e/);
});
test('an empty plan says so', () => assert.match(summary('test/x', { resource_changes: [change('a', ['no-op'])] }), /nothing changes/));
test('another value is another plan, another order is not', () => {
  const one = { resource_changes: [change('a', ['update'], { size: 1 }), change('b', ['create'])] };
  assert.equal(fingerprint(one), fingerprint({ resource_changes: [...one.resource_changes].reverse() }));
  assert.notEqual(fingerprint(one), fingerprint({ resource_changes: [change('a', ['update'], { size: 2 }), change('b', ['create'])] }));
});

test('a pull request has one comment, however often it changes', () => {
  assert.equal(message({ pull: '7', texts: ['a'], known: [{ id: 1, body: 'hello' }] }).path, '/issues/7/comments');
  assert.deepEqual(message({ pull: '7', texts: ['a'], known: [{ id: 5, body: '<!-- plan of terraform -->\nold' }] }).path, '/issues/comments/5');
});
test('a difference becomes one ticket, and none when there is none', () => {
  const same = '**test/a**: nothing changes.\n\n**test/b**: nothing changes.';
  assert.equal(message({ texts: [same], known: [] }), null);
  assert.equal(message({ texts: [same, '**prod/a**: deletes 1.'], known: [] }).body.title, TICKET);
  assert.equal(message({ texts: ['**prod/a**: deletes 1.'], known: [{ title: TICKET }] }), null);
});
