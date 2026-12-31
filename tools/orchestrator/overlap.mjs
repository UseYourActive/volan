// Keeps two agents from changing the same files. A ticket names its files in its text (sections "Where to look" and
// "Alerts" and others, as links or in backticks); a pull request shows them.

/** Sections that name files to change. "References" and "Current state" only explain. */
const SECTIONS = /^## (Where to look|Alerts|Findings|Docs to update)\b[^\n]*\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm;
const PATH = /(?:blob|tree)\/main\/([^)#\s]+)|`([\w.-]+\/[\w./-]+?)(?::\d+)?`/g;
/**
 * Files in which many tickets change different places; Git merges those. The documents of a part, such as
 * services/orders/docs/, count like those of a repository of their own. Measured in an earlier project: four PRs open
 * at once shared the API contract and several documents without a conflict there. The list of checks belongs here too:
 * most tickets only add a step or a job of their own, and one open PR kept twelve tickets waiting for it. A ticket that
 * names only the folder of the workflows adds one. Database migrations stay exclusive, because their numbers must follow
 * each other. Code files stay exclusive too: of 80 pairs of PRs that shared one, 41 conflicted in it, and two changes
 * that Git merges can still contradict each other. Add a file here only after measuring the same for it.
 */
const SHARED = [/(^|\/)(README|CHANGELOG|AGENTS)\.md$/, /(^|\/)docs(\/|$)/, /(^|\/)agents\/playbooks\//, /\/(openapi|commands)\.ya?ml$/, /^\.github\/workflows(\/(build|checks)\.yml)?$/, /\/application\.properties$/];
const counts = (path) => !SHARED.some((s) => s.test(path));

/** The files and folders a ticket will probably change. */
export function filesOfTicket({ body }) {
  const paths = [...(body ?? '').replaceAll('\r\n', '\n').matchAll(SECTIONS)]
    .flatMap(([, , text]) => [...text.matchAll(PATH)].map((m) => (m[1] ?? m[2]).replace(/\/$/, '')));
  return [...new Set(paths)].filter(counts);
}

/** The first file or folder of `a` that `b` has too, or null; a folder contains its files. */
export function sharedFile(a, b) {
  const other = b.filter(counts);
  return a.filter(counts).find((x) => other.some((y) => x === y || x.startsWith(`${y}/`) || y.startsWith(`${x}/`))) ?? null;
}

/** Whether two lists have a file in common; a folder contains its files. */
export const overlap = (a, b) => sharedFile(a, b) !== null;
