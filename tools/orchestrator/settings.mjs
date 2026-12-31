// What a project decides for itself: its repositories (agents/repositories.json) and the rules around them
// (agents/settings.json). Both are read from the trusted copy of main that this file belongs to.
// Usage: node settings.mjs names [<name>]    the repositories of the project, one per line; and the blueprint, if that is the name
//        node settings.mjs blueprint        the name of the blueprint, when it has the same owner
//        node settings.mjs of <kind>        the repository of a kind, or nothing
//        node settings.mjs check <name>     fails when the project has no such repository
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const read = (file) => JSON.parse(readFileSync(new URL(`../../agents/${file}`, import.meta.url), 'utf8'));
export const PROJECT = read('repositories.json');
export const SETTINGS = read('settings.json');

export const REPOSITORIES = PROJECT.repositories;
/**
 * The parts of the project, with the names their repositories have or would have: { name, kind, repo, folder }. A project
 * in one repository lists them there as `parts`; otherwise every repository is one, and its folder is ''.
 */
export const PARTS = partsOf(REPOSITORIES);
export function partsOf(repositories) {
  return repositories.flatMap((r) => (r.parts ? r.parts.map((p) => ({ ...p, repo: r.name })) : [{ ...r, repo: r.name, folder: '' }]));
}
/** What kinds of work a repository holds. */
export const kindsIn = (repository) => (repository.parts ? repository.parts.map((p) => p.kind) : [repository.kind]);
/** A path of a part as its repository knows it. */
export const pathIn = (part, path) => (part.folder ? `${part.folder}/${path}` : path);

/** In a repository of the whole project these two stand at the top. */
const SITE = /^(docs\/|\.vitepress\/|tools\/site\/|package(-lock)?\.json$|project\.json$)/;
/** Files by the kind of the part they belong to, with their paths inside it. */
export function byPart(files, parts = PARTS) {
  const inFolders = parts.filter((p) => p.folder);
  const found = new Map();
  for (const file of files) {
    const part = inFolders.find((p) => file.startsWith(`${p.folder}/`));
    const kind = part?.kind ?? (SITE.test(file) ? 'documentation' : 'devtools');
    const key = part?.name ?? kind;
    if (!found.has(key)) found.set(key, { kind, files: [] });
    found.get(key).files.push(part ? file.slice(part.folder.length + 1) : file);
  }
  return [...found.values()];
}

/** The repository with the epics; tickets are in the repository they change. */
export const EPICS_IN = PROJECT.epics;
/**
 * Where the shared files came from (`blueprint` in agents/settings.json; null: no sync). Changes go back to it only when it
 * belongs to the same owner, because the App of the agents works for one.
 */
export const BLUEPRINT = blueprintOf(SETTINGS.blueprint, process.env.GITHUB_REPOSITORY);
export function blueprintOf(full, home = '') {
  if (!full) return null;
  const [owner, name] = full.split('/');
  const [mine] = home.split('/');
  const own = owner.toLowerCase() === mine.toLowerCase();
  return { full: own ? `${mine}/${name}` : full, name, own };
}
export const kindOf = (name) => (BLUEPRINT?.own && name === BLUEPRINT.name ? 'blueprint' : null) ?? REPOSITORIES.find((r) => r.name === name)?.kind ?? 'other';
/** Who builds a ticket without a `role:*` label. In a repository of the whole project its files say it, when all belong to one builder. */
export function builderOf(kind, files = [], parts = PARTS) {
  const found = kind === 'project' ? new Set(byPart(files, parts).map((p) => builderOf(p.kind))) : new Set([SETTINGS.builders[kind]]);
  return (found.size === 1 && [...found][0]) || 'backend-developer';
}

const DOCUMENT = new RegExp(SETTINGS.documents);
const RULES = SETTINGS.reviews.map((r) => ({ ...r, files: r.files && new RegExp(r.files, 'i') }));

/** The reviews a PR needs, from the files it changes and the kind of its repository. */
export function requiredReviews(files, kind = 'other', parts = PARTS) {
  if (kind === 'project') {
    const all = new Set(byPart(files, parts).flatMap((p) => requiredReviews(p.files, p.kind)));
    return RULES.map((r) => r.role).filter((role, i, roles) => roles.indexOf(role) === i && all.has(role));
  }
  const needed = RULES.filter((r) => (!r.kinds || r.kinds.includes(kind))
    && (!r.files || files.some((f) => r.files.test(f)))
    // Documents of such a repository have a reviewer of their own; anything else in the PR still needs this one.
    && !(r.beyondDocuments?.includes(kind) && files.length > 0 && files.every((f) => DOCUMENT.test(f))));
  return [...new Set(needed.map((r) => r.role))];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, name] = process.argv.slice(2);
  const isBlueprint = Boolean(BLUEPRINT?.own) && name === BLUEPRINT.name;
  if (what === 'names') console.log([...REPOSITORIES.map((r) => r.name), ...(isBlueprint ? [name] : [])].join('\n'));
  else if (what === 'blueprint') console.log(BLUEPRINT?.own ? BLUEPRINT.name : '');
  else if (what === 'of') console.log(PARTS.find((p) => p.kind === name)?.repo ?? '');
  else if (!isBlueprint && !REPOSITORIES.some((r) => r.name === name)) {
    console.error(`"${name}" is not in agents/repositories.json`);
    process.exitCode = 1;
  }
}
