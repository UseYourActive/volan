// The decisions of cluster.mjs, apart from everything that runs, so that they can be tested.
import { join, resolve } from 'node:path';

/** Where a part stands on this computer: in its folder here, or in its repository next to this one. */
export const placeOf = (part, root) => resolve(part.folder ? join(root, part.folder) : part.repo === part.name || !part.repo ? join(root, '..', part.name) : root);

/** What runs in a cluster. The others are left alone. */
const DEPLOYED = ['business-service', 'api-gateway', 'feature-flags', 'web'];

export const runsHere = ({ kind }) => [...DEPLOYED, 'gitops', 'infrastructure'].includes(kind);

/** The parts of the project that are on this computer: { name, kind, short, folder }. */
export function repositories(all, root, isThere) {
  const project = all.find((r) => r.kind === 'devtools').name.replace(/-devtools$/, '');
  return all.filter(runsHere)
    .map((r) => ({ ...r, short: r.name.slice(project.length + 1), folder: placeOf(r, root) })).filter((r) => isThere(r, r.folder));
}

/** Whether the cluster runs it from a commit of its own. */
export const changed = ({ kind }) => DEPLOYED.includes(kind);

/** Services that a contract names but that do not run here, so a stand-in plays them. The sign-in and the receiver of alarms always are. */
export function standIns(used, all) {
  const own = new Set(all.filter((r) => DEPLOYED.includes(r.kind)).map((r) => r.short));
  return [...new Set(['alarms', 'login', ...used.map((u) => u.replace(/-v\d+$/, ''))])].filter((n) => !own.has(n)).sort();
}

/** What the images, the volumes and a build of everything need, with some room: a full disk stops every other program too. */
export const NEEDED_GB = 15;

/** The disks with too little space, in words. @param {{ place: string, free: number }[]} disks free in bytes */
export function tight(disks) {
  return disks.filter((d) => d.free < NEEDED_GB * 1024 ** 3).map((d) => `${d.place} has only ${(d.free / 1024 ** 3).toFixed(1)} GB free, and ${NEEDED_GB} are needed`);
}

/** One line for a program that does not run, with the reason of whoever knows it; null for a healthy one. */
export function unwell({ metadata, status }) {
  if (status.phase === 'Succeeded') return null;
  const waiting = (status.containerStatuses ?? []).find((c) => c.state?.waiting)?.state.waiting;
  if (status.phase === 'Running' && !waiting) return null;
  // Thrown out by the machine (full disk) or never placed on one: then no container knows why
  const reason = waiting ?? (status.reason ? status : (status.conditions ?? []).find((c) => c.status === 'False' && c.message)) ?? {};
  return `${metadata.namespace}/${metadata.name}: ${status.phase} ${reason.reason ?? ''} ${(reason.message ?? '').slice(0, 300)}`.trim();
}

/**
 * What still has to happen, in words; empty when everything runs in the version it should.
 * @param {object[]} applications as Argo CD describes them
 * @param {{ name, sha }[]} expected
 */
export function unready(applications, expected) {
  const by = new Map(applications.map((a) => [a.metadata.name, a]));
  const found = [];
  for (const { name, sha } of expected) {
    const app = by.get(name);
    if (!app) found.push(`${name} (not known yet)`);
    else if (app.spec.source.targetRevision !== sha) found.push(`${name} (still the version before)`);
  }
  for (const app of applications) {
    const { sync, health, operationState } = app.status ?? {};
    if (found.some((f) => f.startsWith(`${app.metadata.name} `))) continue;
    if (sync?.status !== 'Synced') found.push(`${app.metadata.name} (${operationState?.phase === 'Failed' ? 'failed, tries again' : 'being applied'})`);
    // A deploy that runs has not had its smoke test yet
    else if (operationState && operationState.phase !== 'Succeeded') found.push(`${app.metadata.name} (${operationState.phase.toLowerCase()})`);
    else if (health?.status !== 'Healthy') found.push(`${app.metadata.name} (starting)`);
  }
  return found;
}
