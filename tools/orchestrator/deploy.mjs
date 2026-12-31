// Brings new versions to the cluster by writing them into the repository gitops, which Argo CD follows.
//   test: every version of main whose checks are green, by itself      node deploy.mjs test
//   prod: exactly what runs in test, when somebody asks for it         node deploy.mjs prod <service|all>
// One pull request per service, so that a revert takes back one service. Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/devtools
// GITOPS=<folder with a copy of gitops> node tools/orchestrator/deploy.mjs <environment> [service] [--dry-run]
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { all, api, fullName, inRepo } from './gh.mjs';
import { propose } from './propose.mjs';
import { PARTS, pathIn } from './settings.mjs';

/** The images a kind of repository publishes: the name its settings use, and the end of the image's name. */
const IMAGES = { 'business-service': { app: '', 'db-migration': '-db-migration' }, web: { app: '' }, 'api-gateway': {}, 'feature-flags': {} };
const RECENT = 20;

export const deployed = (parts) => parts.filter((p) => IMAGES[p.kind]);
export const shortName = (name, parts = PARTS) => name.slice(parts.find((p) => p.kind === 'devtools').name.length - 'devtools'.length);
export const titleOf = (service, commit, environment) => `chore(${service}): deploy ${commit.slice(0, 7)} to ${environment}`;

/**
 * The version to bring, or null.
 * @param {object} input commits (of main, newest first: { sha, ready }), now (what runs), tried (titles of all earlier pull requests),
 *   service, environment. A version is brought once: after a revert it does not come back by itself.
 */
export function next({ commits, now, tried, service, environment }) {
  for (const { sha, ready } of commits) {
    if (sha === now) return null;
    if (ready) return tried.has(titleOf(service, sha, environment)) ? null : sha;
  }
  return null;
}

/** The digest of an image, or null when it does not exist. */
async function digest(image, tag) {
  const key = process.env.PACKAGES_TOKEN;
  const login = await fetch(`https://ghcr.io/token?scope=repository:${image}:pull`, { headers: key ? { authorization: `Basic ${Buffer.from(`token:${key}`).toString('base64')}` } : {} });
  if (!login.ok) return null;
  const { token } = await login.json();
  const response = await fetch(`https://ghcr.io/v2/${image}/manifests/${tag}`, {
    method: 'HEAD', headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.oci.image.manifest.v1+json' },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`ghcr.io answers ${response.status} for ${image}`);
  return response.headers.get('docker-content-digest');
}

async function imagesOf({ name, kind }, sha) {
  const found = {};
  for (const [key, end] of Object.entries(IMAGES[kind])) {
    const image = `${fullName(name)}${end}`.toLowerCase();
    const value = await digest(image, sha);
    if (!value) return null;
    found[key] = `ghcr.io/${image}:${sha}@${value}`;
  }
  return found;
}

/**
 * The newest versions of main for one part, newest first, as far as next() needs them. A repository of its own changes only
 * for this part. In a repository of the whole project most commits are about something else: a service has a version where
 * its images were made, and a part without images where its folder changed.
 */
export async function versions(part, now, { ask = api, images: made = imagesOf } = {}) {
  const green = async (sha) => (await ask(`/{repo}/commits/${sha}/check-runs?check_name=ci-ok`)).check_runs.some((c) => c.conclusion === 'success');
  const withImages = Object.keys(IMAGES[part.kind]).length > 0;
  let changed = null;
  if (part.folder && !withImages) {
    const [newest] = await ask(`/{repo}/commits?sha=main&path=${encodeURIComponent(part.folder)}&per_page=1`);
    if (!newest) return [];
    changed = newest.sha;
    if (now && Date.parse((await ask(`/{repo}/commits/${now}`)).commit.committer.date) >= Date.parse(newest.commit.committer.date)) return [];
  }
  const found = [];
  for (const { sha } of await ask(`/{repo}/commits?sha=main&per_page=${RECENT}`)) {
    const images = sha !== now && part.folder && withImages ? await made(part, sha) : null;
    const ready = sha !== now && (!part.folder || !withImages || Boolean(images)) && await green(sha);
    found.push({ sha, ready });
    if (ready || sha === now || sha === changed) break;
  }
  return found;
}

async function main([environment, only]) {
  const gitops = PARTS.find((p) => p.kind === 'gitops');
  if (!gitops) return console.log('The project has no gitops yet');
  const folder = join(resolve(process.env.GITOPS ?? 'gitops'), gitops.folder);
  const { application, home, read } = await import(pathToFileURL(join(folder, 'tools/gitops/app.mjs')));
  const running = (env, service) => {
    const file = join(folder, 'apps', env, `${service}.yaml`);
    return existsSync(file) ? read(readFileSync(file, 'utf8')) : null;
  };
  const known = deployed(PARTS).map((p) => ({ ...p, service: shortName(p.name) }));
  if (environment === 'prod' && only !== 'all' && !known.some((r) => r.service === only)) throw new Error(`Name one of: all, ${known.map((r) => r.service).join(', ')}`);
  for (const part of known) {
    const { repo, service } = part;
    const branch = `deploy/${environment}-${service}`;
    try {
      let version = null;
      if (environment === 'prod') {
        if (only !== 'all' && only !== service) continue;
        version = running('test', service);
        if (!version || version.commit === running('prod', service)?.commit) version = null;
      } else {
        const now = running('test', service)?.commit;
        const commits = await inRepo(repo, () => versions(part, now));
        const tried = new Set((await inRepo(gitops.repo, () => all(`/{repo}/pulls?state=closed&head=${fullName('x').split('/')[0]}:${branch}`))).map((p) => p.title));
        const commit = next({ commits, now, tried, service, environment });
        const images = commit && await imagesOf(part, commit);
        if (commit && !images) console.log(`${service}: the images of ${commit.slice(0, 7)} are not there yet`);
        version = images && { commit, images };
      }
      if (!version) { console.log(`${service}: nothing new for ${environment}`); continue; }
      const { commit, images } = version;
      const before = running(environment, service)?.commit;
      const url = `https://github.com/${fullName(repo)}`;
      await inRepo(gitops.repo, () => propose({
        files: { [pathIn(gitops, `apps/${environment}/${service}.yaml`)]: application({ ...home(folder), environment, service, commit, images }) },
        title: titleOf(service, commit, environment), branch,
        body: `${before ? `What changes: ${url}/compare/${before}...${commit}` : `The first version in ${environment}: ${url}/tree/${commit}`}\n\nTo go back, revert this pull request.`,
      }));
    } catch (error) { // one service must not stop the others
      console.log(`::error::${service}: ${error.message.slice(0, 500)}`);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!['test', 'prod'].includes(args[0])) { console.error('Name test or prod'); process.exit(2); }
  await main(args);
}
