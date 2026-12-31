// The checks that only a service needs, each with an example that is fine and one that breaks every rule.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { check as manifests, judge } from './manifests.mjs';
import { check as requirements } from './requirements.mjs';
import { check as settings } from './settings.mjs';

const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
function repo(contents) {
  const dir = mkdtempSync(join(tmpdir(), 'service-'));
  made.push(dir);
  execFileSync('git', ['init', '-q'], { cwd: dir });
  for (const [file, text] of Object.entries(contents)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
  return dir;
}
function assertProblems(found, ...patterns) {
  for (const pattern of patterns) assert.ok(found.some((f) => pattern.test(f)), `${pattern} not in\n${found.join('\n')}`);
  assert.equal(found.length, patterns.length, found.join('\n'));
}
const texts = (result) => result.problems.map((p) => `${p.file}:${p.line ?? 1} ${p.text}`);

test('requirements: own number, a test that exists', () => {
  const test1 = { 'app/src/test/java/OrderTest.java': 'void aTooLargeOrderIsRefused() {}' };
  assert.deepEqual(texts(requirements(repo({ ...test1, 'docs/requirements.md': '| ORD-001 | It MUST | `OrderTest.aTooLargeOrderIsRefused` |\n' }))), []);
  assertProblems(texts(requirements(repo({ ...test1, 'docs/requirements.md': [
    '| ORD-001 | It MUST | `OrderTest.gone` |', '| ORD-001 | It MUST | `OrderTest` |', '| ORD-002 | It MUST | later |', '| ORD-003 | It MUST | `GoneTest.a` |', ''].join('\n') }))),
  /:1 ORD-001 .*gone/, /:2 ORD-001 is there twice/, /:3 ORD-002 names no test/, /:4 ORD-003 .*GoneTest/);
  const kotlin = { 'app/src/test/kotlin/PageTest.kt': 'class PageTest { @Test fun itOpens() {} }' };
  assert.deepEqual(texts(requirements(repo({ ...kotlin, 'docs/requirements.md': '| AND-001 | It MUST | `PageTest.itOpens` |\n' }))), []);
  assertProblems(texts(requirements(repo({ ...kotlin, 'docs/requirements.md': '| AND-001 | It MUST | `PageTest.itCloses` |\n| AND-002 | It MUST | `OtherTest` |\n' }))),
    /:1 AND-001 .*PageTest\.itCloses, which does not exist/, /:2 AND-002 .*OtherTest, which does not exist/);
  assert.ok(requirements(repo({ 'docs/requirements.md': '| Id | Rule | Test |\n' })).skipped);
});

test('settings: complete for each environment, no leftovers, no secrets', () => {
  const source = { 'app/src/main/resources/application.properties': '# ${COMMENT}\n%test.a=${ONLY_TEST}\na=${NEEDED}\n%prod.b=${DB_PASSWORD}\nc=${OPTIONAL:x}\n',
    'assembly-kubernetes/base/deployment.yaml': 'env:\n  - name: DB_PASSWORD\n    valueFrom: { secretKeyRef: { name: x, key: y } }\n' };
  assert.deepEqual(texts(settings(repo({ ...source, 'assembly-kubernetes/overlays/test/settings.env': 'NEEDED=1\nOPTIONAL=2\n' }))), []);
  assertProblems(texts(settings(repo({ ...source, 'assembly-kubernetes/overlays/test/settings.env': 'OLD=1\nDB_PASSWORD=2\n' }))),
    /NEEDED is missing/, /:1 OLD is set/, /:2 DB_PASSWORD comes from a Secret/);
});

const good = `apiVersion: apps/v1
kind: Deployment
metadata:
  labels:
    a: b
  name: orders
spec:
  template:
    spec:
      containers:
      - image: registry/orders:1.2.3
        lifecycle:
          preStop:
            exec:
              command:
              - sleep
              - "10"
        livenessProbe:
          a: b
        readinessProbe:
          a: b
        resources:
          limits:
            memory: 512Mi
          requests:
            cpu: 100m
            memory: 512Mi
        securityContext:
          readOnlyRootFilesystem: true
      securityContext:
        runAsNonRoot: true
      terminationGracePeriodSeconds: 60
---
kind: HorizontalPodAutoscaler
spec:
  minReplicas: 2
  scaleTargetRef:
    name: orders
---
kind: PodDisruptionBudget
`;
test('manifests: what a deploy relies on', () => {
  assert.deepEqual(judge('prod', good, 20), []);
  assert.deepEqual(judge('test', good.replace('minReplicas: 2', 'minReplicas: 1'), 20), []);
  const bad = good.replace('runAsNonRoot: true', '').replace('readOnlyRootFilesystem: true', '').replace('          limits:\n            memory: 512Mi\n', '')
    .replace('            cpu: 100m\n', '').replace(':1.2.3', ':latest').replace('livenessProbe', 'x').replace('readinessProbe', 'y').replace('Seconds: 60', 'Seconds: 30')
    .replace('minReplicas: 2', 'minReplicas: 1').replace('kind: PodDisruptionBudget', '');
  assertProblems(judge('prod', bad, 20), /root/, /its own files/, /limit for memory/, /asks for no/, /latest/, /30 s, but needs 10 s before and 20 s/, /no readinessProbe/, /no livenessProbe/, /fewer than two/, /PodDisruptionBudget/);
});

test('manifests: files that cannot be built are a problem, none is no pass', () => {
  assert.ok(manifests(repo({ 'a.md': '' })).skipped);
  assertProblems(texts(manifests(repo({ 'assembly-kubernetes/overlays/test/kustomization.yaml': 'resources: [../../base]\n' }))), /cannot be built/);
});
