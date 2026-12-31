// Thin GitHub access for the orchestrator tools. The agents of a project work in several repositories, but run in one:
// in a path, {repo} is the repository being worked on and {home} the one these tools live in (devtools), which has the
// runs, the plan's limit and the records. GH_TOKEN and GITHUB_REPOSITORY (home) come from Actions; a run that works on
// one repository names it in TARGET_REPOSITORY, and the orchestrator goes through all of them with inRepo().
// The blueprint may have a token of its own (BLUEPRINT_TOKEN): when the App has no access to it, only the sync stops.
import { AsyncLocalStorage } from 'node:async_hooks';
import { BLUEPRINT } from './settings.mjs';

const API = 'https://api.github.com';
const current = new AsyncLocalStorage();

/** owner/name of the repository of these tools. */
export const home = () => process.env.GITHUB_REPOSITORY;
/** owner/name of a repository of the project; all have the owner of home. */
export const fullName = (name) => (name.includes('/') ? name : `${home().split('/')[0]}/${name}`);
/** owner/name of the repository being worked on. */
export const repo = () => current.getStore() ?? (process.env.TARGET_REPOSITORY ? fullName(process.env.TARGET_REPOSITORY) : home());
/** Its name without the owner. */
export const repoName = () => repo()?.split('/')[1];
/** Runs `work` with {repo} meaning this repository, also in everything it awaits. */
export const inRepo = (name, work) => current.run(fullName(name), work);

/** The alerts have a token of their own (ALERTS_TOKEN), so the App needs that right only in a project of several repositories. */
const tokenFor = (path) => (path.includes('/code-scanning/') && process.env.ALERTS_TOKEN) || (process.env.BLUEPRINT_TOKEN && BLUEPRINT && repo() === BLUEPRINT.full && !path.includes('{home}') ? process.env.BLUEPRINT_TOKEN : process.env.GH_TOKEN);

/**
 * The environment for a Git command that reads from GitHub. The token is not stored with the address and is no argument:
 * that would be part of the error message when git fails, and so of the log. GitHub hides the token there, not this form of it.
 */
export const gitEnv = (token) => (token ? {
  ...process.env, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.extraheader',
  GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}`,
} : process.env);

export async function api(path, { method = 'GET', body, allow = [] } = {}) {
  const url = path.startsWith(`${API}/`) ? path : `${API}${path.replace('{repo}', `repos/${repo()}`).replace('{home}', `repos/${home()}`)}`;
  const response = await fetch(url, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${tokenFor(path)}`,
      'x-github-api-version': '2022-11-28',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (allow.includes(response.status)) return null;
  if (!response.ok) {
    throw Object.assign(new Error(`${method} ${path}: ${response.status} ${await response.text()}`), { status: response.status });
  }
  return response.status === 204 ? null : response.json();
}

/** A GraphQL question about the repository being worked on ($owner, $name). It has a limit of its own, apart from the other requests. */
export async function graphql(query, variables = {}) {
  const [owner, name] = repo().split('/');
  const { data, errors } = await api('/graphql', { method: 'POST', body: { query, variables: { owner, name, ...variables } } });
  if (!data?.repository) throw new Error(errors?.map((e) => e.message).join('; ') || 'no answer');
  return data;
}

/** Starts a workflow of these tools. */
export const dispatch = (file, inputs = {}) => api(`/{home}/actions/workflows/${file}/dispatches`, { method: 'POST', body: { ref: 'main', inputs } });

/** Every page of a list endpoint; `key` names the array inside object responses. */
export async function all(path, key) {
  const items = [];
  for (let page = 1; ; page++) {
    const data = await api(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    const chunk = key ? data[key] : data;
    items.push(...chunk);
    if (chunk.length < 100) return items;
  }
}

/** Merges a pull request ({ number, id: its node_id, sha }) as soon as its checks are green, and only this commit of it. */
export async function mergeWhenGreen({ number, id, sha }, { wait = 3000, patience = 6 } = {}) {
  const { errors } = await api('/graphql', { method: 'POST', body: {
    query: `mutation($id: ID!, $sha: GitObjectID!) {
      enablePullRequestAutoMerge(input: {pullRequestId: $id, mergeMethod: SQUASH, expectedHeadOid: $sha}) { clientMutationId } }`,
    variables: { id, sha },
  } });
  if (!errors) return;
  // The pull request learns of a new commit on its branch a few seconds later. Another commit than ours stays an error
  if (patience > 0 && errors.some((e) => /expected head oid does not match/i.test(e.message))) {
    await new Promise((resolve) => setTimeout(resolve, wait));
    return mergeWhenGreen({ number, id, sha }, { wait, patience: patience - 1 });
  }
  // GitHub refuses to wait for checks that are green already
  if (!errors.some((e) => /clean status/i.test(e.message))) throw new Error(JSON.stringify(errors));
  await api(`/{repo}/pulls/${number}/merge`, { method: 'PUT', body: { merge_method: 'squash', sha } });
}

export async function setLabels(issue, { add = [], remove = [] }) {
  for (const label of remove) {
    await api(`/{repo}/issues/${issue}/labels/${encodeURIComponent(label)}`, { method: 'DELETE', allow: [404] });
  }
  if (add.length) await api(`/{repo}/issues/${issue}/labels`, { method: 'POST', body: { labels: add } });
}
