// Writes which version of a service runs in an environment. Machines call it (devtools, "Deploy"); people read the result.
// Usage: node tools/gitops/app.mjs set <environment> <service> <commit> [<image name>=<address>@<digest> ...]
//        node tools/gitops/app.mjs promote <service>     production gets exactly what runs in test
//        node tools/gitops/app.mjs list
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ENVIRONMENTS = ['local', 'test', 'prod'];
/** Written by hand: what every cluster has. */
export const BY_HAND = ['secrets', 'monitoring'];
const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/**
 * Where Argo CD reads this, such as https://github.com/Somebody/shop-gitops: owner and project are in it. `together`: the whole
 * project is one repository, https://github.com/Somebody/shop, and this is its folder gitops.
 */
export function home(root) {
  const text = readFileSync(join(root, 'bootstrap/root-test.yaml'), 'utf8');
  const [, base, name] = /repoURL: (\S+\/)(\S+)\s/.exec(text);
  const together = /^ {4}path: gitops\//m.test(text);
  return { base, project: together ? name : name.replace(/-gitops$/, ''), together };
}

const WITH_REPOSITORY = ['bootstrap/root-', 'apps/'];
/**
 * Turns a copy of the folder gitops into a repository of its own. The cluster on a computer gets every part by itself, so
 * that a change of one does not start the others again.
 */
export function alone(root) {
  const { base, project, together } = home(root);
  if (!together) return;
  const files = readdirSync(root, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => f.endsWith('.yaml'));
  const change = (f, how) => writeFileSync(join(root, f), how(readFileSync(join(root, f), 'utf8').replaceAll('\r\n', '\n')));
  for (const f of files.filter((x) => WITH_REPOSITORY.some((w) => x.startsWith(w)))) {
    change(f, (text) => text.replaceAll(`repoURL: ${base}${project}\n`, `repoURL: ${base}${project}-gitops\n`).replace(/^( {4}path: )gitops\//m, '$1'));
  }
  change('bootstrap/argocd/base/projects.yaml', (text) => text.replaceAll(`"${base}${project}"`, `"${base}${project}-*"`));
}
/** The folder of a service in a repository of the whole project. */
const folderOf = (service) => (['web', 'api-gateway', 'feature-flags'].includes(service) ? service : `services/${service}`);

/** One file for one service: the commit for its settings, and the images made from the same commit. */
export function application({ base, project, together = false, environment, service, commit, images = {} }) {
  if (!ENVIRONMENTS.includes(environment)) throw new Error(`the environment is one of ${ENVIRONMENTS.join(', ')}`);
  if (!NAME.test(service) || BY_HAND.includes(service)) throw new Error(`${service} is no name of a service`);
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('the commit is needed in full, 40 characters: a branch or a tag can change');
  for (const [name, address] of Object.entries(images)) {
    if (environment !== 'local' && !/^\S+:[0-9a-f]{40}@sha256:[0-9a-f]{64}$/.test(address)) throw new Error(`the image ${name} needs commit and digest`);
    if (!address.includes(`:${commit}`)) throw new Error(`the image ${name} was not made from the commit ${commit}`);
  }
  const path = `${together ? `${folderOf(service)}/` : ''}${service === 'feature-flags' ? '' : 'assembly-kubernetes/'}overlays/${environment}`;
  const lines = Object.entries(images).sort().map(([name, address]) => `        - ${name}=${address}\n`).join('');
  return `# Written by tools/gitops/app.mjs
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: ${service}
  namespace: argocd
spec:
  project: services
  source:
    repoURL: ${base}${project}${together ? '' : `-${service}`}
    targetRevision: ${commit}
    path: ${path}
${lines ? `    kustomize:\n      images:\n${lines}` : ''}  destination: { server: "https://kubernetes.default.svc", namespace: ${project}-${environment} }
  syncPolicy:
    automated: { prune: true, selfHeal: true }
    syncOptions: [CreateNamespace=true, ServerSideApply=true]
    retry: { limit: 5 }
`;
}

export function read(text) {
  return {
    service: /^ {2}name: (\S+)$/m.exec(text)?.[1], commit: /^ {4}targetRevision: (\S+)$/m.exec(text)?.[1],
    images: Object.fromEntries([...text.matchAll(/^ {8}- ([\w-]+)=(\S+)$/gm)].map((m) => [m[1], m[2]])),
  };
}

export const services = (root, environment) => readdirSync(join(root, 'apps', environment)).filter((f) => f.endsWith('.yaml')).map((f) => f.slice(0, -5))
  .filter((f) => !BY_HAND.includes(f)).sort();
const file = (root, environment, service) => join(root, 'apps', environment, `${service}.yaml`);

export function set(root, environment, service, commit, images) {
  const text = application({ ...home(root), environment, service, commit, images });
  writeFileSync(file(root, environment, service), text);
  return text;
}

export function promote(root, service) {
  if (!existsSync(file(root, 'test', service))) throw new Error(`${service} does not run in test, so nobody has tried it`);
  const { commit, images } = read(readFileSync(file(root, 'test', service), 'utf8'));
  return set(root, 'prod', service, commit, images);
}

export function list(root) {
  const all = [...new Set(['test', 'prod'].flatMap((e) => services(root, e)))].sort();
  const version = (e, s) => (existsSync(file(root, e, s)) ? read(readFileSync(file(root, e, s), 'utf8')).commit.slice(0, 7) : '-');
  return ['| Service | test | prod |', '| --- | --- | --- |', ...all.map((s) => `| ${s} | ${version('test', s)} | ${version('prod', s)} |`)].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...args] = process.argv.slice(2);
  try {
    if (command === 'set') set(process.cwd(), args[0], args[1], args[2], Object.fromEntries(args.slice(3).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)])));
    else if (command === 'promote') promote(process.cwd(), args[0]);
    else if (command === 'list') console.log(list(process.cwd()));
    else throw new Error('Use set, promote or list');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
