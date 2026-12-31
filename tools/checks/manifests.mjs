// Builds the Kubernetes files of every environment and checks what a deploy relies on. Reads files only, never a cluster.
import { spawnSync } from 'node:child_process';
import { files, read } from './lib.mjs';

const number = (text, pattern) => Number(pattern.exec(text)?.[1] ?? NaN);

/** The rules for one environment, as text that kubectl has put into its usual form. */
export function judge(environment, yaml, shutdownSeconds = 0) {
  const problems = [];
  const documents = yaml.split(/^---$/m);
  const ofKind = (kind) => documents.filter((d) => new RegExp(`^kind: ${kind}$`, 'm').test(d));
  const nameOf = (d) => /^metadata:\n(?: {2}.*\n)*? {2}name: (.+)$/m.exec(d)?.[1] ?? '?';
  for (const pods of [...ofKind('Deployment'), ...ofKind('StatefulSet'), ...ofKind('Job'), ...ofKind('CronJob')]) {
    const say = (t) => problems.push(`${nameOf(pods)}: ${t}`);
    const containers = pods.match(/^\s+(?:- )?image: .+$/gm)?.length ?? 0;
    if (!/runAsNonRoot: true/.test(pods)) say('may run as root (runAsNonRoot: true)');
    if ((pods.match(/readOnlyRootFilesystem: true/g) ?? []).length < containers) say('a container can write to its own files (readOnlyRootFilesystem: true)');
    if ((pods.match(/^\s+limits:\n(?:\s+cpu: .+\n)?\s+memory: /gm) ?? []).length < containers) say('a container has no limit for memory');
    if ((pods.match(/^\s+requests:\n\s+cpu: .+\n\s+memory: /gm) ?? []).length < containers) say('a container asks for no processor or memory');
    if (/image: \S+:latest$/m.test(pods)) say('an image has the version "latest", so nobody knows what runs');
  }
  for (const service of ofKind('Deployment')) {
    const say = (t) => problems.push(`${nameOf(service)}: ${t}`);
    const patience = number(service, /terminationGracePeriodSeconds: (\d+)/);
    const pause = number(service, /- sleep\n\s+- "?(\d+)"?/) || 0;
    if (!(patience > pause + shutdownSeconds)) say(`is stopped after ${patience} s, but needs ${pause} s before and ${shutdownSeconds} s for its running work`);
    for (const probe of ['readinessProbe', 'livenessProbe']) if (!service.includes(`${probe}:`)) say(`has no ${probe}`);
    if (/^prod/.test(environment)) {
      const scaler = ofKind('HorizontalPodAutoscaler').find((d) => d.includes(`name: ${nameOf(service)}\n`));
      const copies = scaler ? number(scaler, /minReplicas: (\d+)/) : number(service, /^ {2}replicas: (\d+)/m);
      if (!(copies >= 2)) say('has fewer than two copies in production');
      if (!ofKind('PodDisruptionBudget').length) say('has no PodDisruptionBudget: all copies may go away at once');
    }
  }
  return problems;
}

/** Also looked at in every part, when the repository holds the whole project. */
export const IN_PARTS = true;

export function check(root) {
  const overlays = [...new Set(files(root, /^assembly-kubernetes\/overlays\/[^/]+\/kustomization\.yaml$/).map((f) => f.split('/')[2]))];
  if (!overlays.length) return { skipped: 'no Kubernetes files' };
  const shutdown = number(read(root, 'app/src/main/resources/application.properties') ?? '', /^quarkus\.shutdown\.timeout=(\d+)S?$/m) || 0;
  const problems = [];
  for (const name of overlays) {
    const file = `assembly-kubernetes/overlays/${name}/kustomization.yaml`;
    const built = spawnSync('kubectl', ['kustomize', `assembly-kubernetes/overlays/${name}`], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (built.error) throw new Error(`kubectl does not start: ${built.error.message}`);
    if (built.status !== 0) problems.push({ file, text: `cannot be built: ${built.stderr.trim().split('\n').at(-1).slice(0, 300)}` });
    else problems.push(...judge(name, built.stdout, shutdown).map((text) => ({ file, text })));
  }
  return { problems, looked: overlays.length };
}
