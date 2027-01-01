// Whether the copies of a service fit into the connections of PostgreSQL, with small made-up services.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { check, kubectl, PLACES } from './connections.mjs';

const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
function repo(contents) {
  const dir = mkdtempSync(join(tmpdir(), 'connections-'));
  made.push(dir);
  execFileSync('git', ['init', '-q'], { cwd: dir });
  for (const [file, text] of Object.entries(contents)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
  return dir;
}

const SETTINGS = 'app/src/main/resources/application.properties';
const OVERLAY = 'assembly-kubernetes/overlays/prod';
const pool = (size) => `quarkus.datasource.db-kind=postgresql\nquarkus.datasource.jdbc.max-size=${size}\n`;
const rolling = (maxSurge) => `{ type: RollingUpdate, rollingUpdate: { maxUnavailable: 0, maxSurge: ${maxSurge} } }`;
const deployment = ({ replicas, strategy, name = 'orders' } = {}) => [
  'apiVersion: apps/v1', 'kind: Deployment', `metadata: { name: ${name}, labels: { app: x } }`, 'spec:',
  ...(replicas === undefined ? [] : [`  replicas: ${replicas}`]), ...(strategy ? [`  strategy: ${strategy}`] : []),
  '  selector: { matchLabels: { app: x } }',
  '  template: { metadata: { labels: { app: x } }, spec: { containers: [{ name: app, image: "registry/orders:1" }] } }', ''].join('\n');
const autoscaler = (most, target = 'orders') => ['---', 'apiVersion: autoscaling/v2', 'kind: HorizontalPodAutoscaler',
  'metadata: { name: orders }', 'spec:', `  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: ${target} }`,
  '  minReplicas: 1', ...(most === undefined ? [] : [`  maxReplicas: ${most}`]), ''].join('\n');
const service = (settings, yaml) => repo({
  [SETTINGS]: settings, [`${OVERLAY}/kustomization.yaml`]: 'resources: [service.yaml]\n', [`${OVERLAY}/service.yaml`]: yaml });
const texts = (result) => {
  assert.equal(result.skipped, undefined);
  return result.problems.map((p) => `${p.file}:${p.line ?? 1} ${p.text}`);
};
/** What the check says about a pool and a deployment; with one pool connection the sum is the number of copies. */
const found = (settings, yaml) => texts(check(service(settings, yaml)));
function assertProblems(problems, ...patterns) {
  for (const pattern of patterns) assert.ok(problems.some((p) => pattern.test(p)), `${pattern} not in\n${problems.join('\n')}`);
  assert.equal(problems.length, patterns.length, problems.join('\n'));
}

test('6 + 1 copies: a pool of 16 is too much, a pool of 8 fits', () => {
  const yaml = deployment({ strategy: rolling(1) }) + autoscaler(6);
  assertProblems(found(pool(16), yaml), /overlays\/prod\/kustomization\.yaml:1 prod: orders may open 112 .* at most 60 .*\(6 \+ 1 copies\) x a pool of 16/);
  assert.deepEqual(found(pool(8), yaml), []);
});

test('each overlay is looked at, and only the one that needs too much is named', () => {
  const overlay = (name, most) => ({ [`assembly-kubernetes/overlays/${name}/kustomization.yaml`]: 'resources: [service.yaml]\n',
    [`assembly-kubernetes/overlays/${name}/service.yaml`]: deployment({ strategy: rolling(1) }) + autoscaler(most) });
  const result = check(repo({ [SETTINGS]: pool(16), ...overlay('local', 2), ...overlay('prod', 6), ...overlay('test', 2) }));
  assert.equal(result.looked, 3);
  assertProblems(texts(result), /prod: .*112/);
});

test('exactly 60 passes, 61 does not', () => {
  const copies = (most) => deployment({ strategy: rolling(1) }) + autoscaler(most);
  assert.deepEqual(found(pool(10), copies(5)), []);
  assert.deepEqual(found(pool(1), copies(59)), []);
  assertProblems(found(pool(1), copies(60)), /may open 61 /);
});

test('copies more during a deploy: a number, a percentage rounded up, 25 % when missing, none with Recreate', () => {
  const sum = (strategy, replicas = 61) => Number(/may open (\d+) /.exec(found(pool(1), deployment({ replicas, strategy })).join())?.[1]);
  assert.equal(sum(rolling(3)), 64);
  assert.equal(sum(rolling('"10%"')), 68);
  assert.equal(sum(undefined), 77);
  assert.equal(sum('{ type: RollingUpdate }'), 77);
  assert.equal(sum('{ type: Recreate }'), 61);
  assert.deepEqual(found(pool(1), deployment({ replicas: 60, strategy: '{ type: Recreate }' })), []);
  assertProblems(found(pool(1), deployment({ replicas: 1, strategy: rolling('many') })), /maxSurge is "many"/);
  assertProblems(found(pool(1), deployment({ replicas: 1, strategy: rolling('"x%"') })), /maxSurge is "x%"/);
});

test('without an autoscaler of its own the replicas count, and 1 when they are missing', () => {
  const strategy = rolling(0);
  assertProblems(found(pool(30), deployment({ replicas: 3, strategy })), /\(3 \+ 0 copies\)/);
  assertProblems(found(pool(61), deployment({ strategy })), /\(1 \+ 0 copies\)/);
  assertProblems(found(pool(61), deployment({ strategy }) + autoscaler(9, 'another')), /\(1 \+ 0 copies\)/);
});

test('copies that cannot be read are a problem, never a pass', () => {
  assertProblems(found(pool(1), deployment() + autoscaler()), /orders: maxReplicas of its autoscaler is missing/);
  assertProblems(found(pool(1), deployment() + autoscaler('many')), /orders: maxReplicas of its autoscaler/);
  assertProblems(found(pool(1), deployment({ replicas: 'many' })), /orders: replicas is missing or no whole number/);
  assertProblems(found(pool(1), autoscaler(2)), /has 0 Deployments/);
  assertProblems(found(pool(1), `${deployment()}---\n${deployment({ name: 'second' })}`), /has 2 Deployments/);
});

test('a pool that is missing or cannot be read is a problem that names the property', () => {
  const yaml = deployment({ replicas: 1 });
  const missing = /application\.properties:1 quarkus\.datasource\.jdbc\.max-size is missing/;
  assertProblems(found('quarkus.datasource.db-kind=postgresql\n', yaml), missing);
  assertProblems(found('quarkus.datasource.db-kind=postgresql\n# quarkus.datasource.jdbc.max-size=8\n', yaml), missing);
  assertProblems(found('quarkus.datasource.db-kind=postgresql\n%test.quarkus.datasource.jdbc.max-size=8\n%dev,test.quarkus.datasource.jdbc.max-size=8\n', yaml), missing);
  for (const value of ['', 'many', '8.5', '-8', '0', '${POOL:8}']) {
    assertProblems(found(pool(value), yaml), /application\.properties:2 quarkus\.datasource\.jdbc\.max-size is ".*", but has to be a whole number/);
  }
});

test('lines for tests do not count, and the higher value counts beside one for production', () => {
  const yaml = deployment({ replicas: 1, strategy: rolling(0) });
  assert.deepEqual(found(`${pool(8)}%test.quarkus.datasource.jdbc.max-size=99\n%dev.quarkus.datasource.jdbc.max-size=99\n`, yaml), []);
  assertProblems(found(`${pool(8)}%prod.quarkus.datasource.jdbc.max-size=70\n`, yaml), /may open 70 /);
  assertProblems(found(`${pool(70)}%prod.quarkus.datasource.jdbc.max-size=8\n`, yaml), /may open 70 /);
});

test('a setting is read with each way to write it', () => {
  const yaml = deployment({ replicas: 1, strategy: rolling(0) });
  for (const line of ['NAME=70', '  NAME = 70  ', 'NAME:70', 'NAME : 70', 'NAME 70', '%prod.NAME=70', '%{prod,test}.NAME=70']) {
    const settings = `\n! NAME=99\nquarkus.datasource.db-kind=postgresql\n${line}\n`.replaceAll('NAME', 'quarkus.datasource.jdbc.max-size');
    assertProblems(found(settings, yaml), /may open 70 /);
  }
});

test('kubectl is started from its fixed places, the first that has it, and a missing one is never a pass', () => {
  const run = kubectl(['-p', '"started"'], tmpdir(), ['/nonexistent/kubectl', process.execPath]);
  assert.equal(run.stdout.trim(), 'started');
  assert.throws(() => kubectl([], tmpdir(), ['/nonexistent/a', '/nonexistent/b']), /kubectl not found as \/nonexistent\/a or \/nonexistent\/b/);
  assert.throws(() => kubectl([], tmpdir(), [tmpdir()]), /kubectl does not start/);
  assert.deepEqual(PLACES.filter((p) => p.startsWith('/usr/local/bin/')), []);
});

test('an overlay that cannot be built is a problem', () => {
  assertProblems(texts(check(repo({ [SETTINGS]: pool(8), [`${OVERLAY}/kustomization.yaml`]: 'resources: [../../base]\n' }))), /overlays\/prod\/kustomization\.yaml:1 cannot be built/);
});

test('a part without overlays or without a database is skipped', () => {
  assert.equal(check(repo({ [SETTINGS]: pool(16) })).skipped, 'no Kubernetes files');
  const overlay = { [`${OVERLAY}/kustomization.yaml`]: 'resources: []\n' };
  assert.equal(check(repo(overlay)).skipped, 'no database');
  assert.equal(check(repo({ ...overlay, [SETTINGS]: 'quarkus.application.name=orders\n# quarkus.datasource.db-kind=postgresql\n' })).skipped, 'no database');
});
