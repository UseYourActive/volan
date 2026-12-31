// A script's own pull request: files on a branch on top of main, merged by itself when its checks are green.
import { all, api, mergeWhenGreen, repo } from './gh.mjs';
import { dryRun } from './tickets.mjs';

const owner = () => repo().split('/')[0];
export const openPull = async (branch) => (await all(`/{repo}/pulls?state=open&head=${owner()}:${branch}`))[0] ?? null;

/**
 * Opens the pull request, or brings an open one up to date.
 * @param {object} change files (path to text, or null to remove it), title, body, branch,
 *   open: false only puts the branch there, for a change that the owner has to propose
 */
export async function propose({ files, title, body, branch, open: mayOpen = true }) {
  const { object: { sha: main } } = await api('/{repo}/git/ref/heads/main');
  const open = await openPull(branch);
  if (open?.title === title && (await api(`/{repo}/compare/main...${branch}`)).behind_by === 0) return console.log(`${title}: #${open.number} waits for its checks`);
  if (dryRun) return console.log(`would open: ${title}`);
  const tree = await api('/{repo}/git/trees', { method: 'POST', body: { base_tree: main, tree: Object.entries(files).map(([path, content]) => ({
    path, mode: path.startsWith('.githooks/') ? '100755' : '100644', type: 'blob', ...(content === null ? { sha: null } : { content }),
  })) } });
  const { sha } = await api('/{repo}/git/commits', { method: 'POST', body: { message: title, tree: tree.sha, parents: [main] } });
  if (!await api(`/{repo}/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha, force: true }, allow: [404, 422] })) {
    await api('/{repo}/git/refs', { method: 'POST', body: { ref: `refs/heads/${branch}`, sha } });
  }
  if (!open && !mayOpen) return console.log(`${title}: on the branch ${branch}`);
  const pull = open ? await api(`/{repo}/pulls/${open.number}`, { method: 'PATCH', body: { title, body } })
    : await api('/{repo}/pulls', { method: 'POST', body: { title, body, head: branch, base: 'main' } });
  await mergeWhenGreen({ number: pull.number, id: pull.node_id, sha });
  console.log(`${title}: #${pull.number}`);
}
