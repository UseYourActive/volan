// Shares the places for agents between the repositories of the project. Each repository decides for itself
// (decide.mjs); this chooses what really starts. Pure, so every rule is unit-tested.
import { MAIN_REPAIR, priority } from './decide.mjs';

/** Work that an earlier run began goes before new tickets, in every repository. */
const isNew = (action) => action.reason === 'start';

/**
 * @param {{ state: object, actions: object[], reasons: object[] }[]} decisions one per repository
 * @param {{ places: number }} free how many more agents may start in the whole project
 * @returns {{ state, actions, reasons }[]} the same with only the chosen runs. Everything that needs no agent, such as
 *   merging, stays. A ticket whose run was not chosen gets the reason for it.
 */
export function share(decisions, { places, total }) {
  const wanted = decisions.flatMap(({ state, actions }, repo) => actions.filter((a) => a.type === 'run').map((action, at) => {
    const ticket = state.issues.find((i) => i.number === action.issue);
    return { action, repo, at, repair: Boolean(state.mainRed) && ticket?.title === MAIN_REPAIR, urgency: ticket ? priority(ticket) : 1, running: (state.running ?? []).length };
  }));
  // With equal urgency the repository with fewer agents at work goes first; inside one its own order stays.
  wanted.sort((a, b) => b.repair - a.repair || isNew(a.action) - isNew(b.action) || a.urgency - b.urgency || a.running - b.running || a.repo - b.repo || a.at - b.at);
  // While the plan has no capacity one run tries it for all repositories
  const probe = wanted.some((w) => w.action.probe);
  const chosen = new Set(wanted.slice(0, Math.max(0, probe ? Math.min(1, places) : places)).map((w) => w.action));
  return decisions.map(({ state, actions, reasons }) => {
    const left = actions.filter((a) => a.type === 'run' && !chosen.has(a));
    const missed = new Set(left.map((a) => a.issue).filter((n) => n && !actions.some((a) => a.issue === n && chosen.has(a))));
    return {
      state,
      actions: actions.filter((a) => !left.includes(a)),
      reasons: reasons.map((r) => (missed.has(r.issue)
        ? { ...r, reasons: [{ kind: 'no-free-place', slots: total, limit: 'agents' }, ...r.reasons.filter((x) => x.kind !== 'next')] } : r)),
    };
  });
}

/**
 * Which tickets named in "Depends on:" lines are done: for each repository the closed ones among those its tickets
 * name. What is not open is closed; a ticket of a repository that could not be read counts as open, so its work waits.
 * @param {{ repo: string, open: Set<number>, named: (number | string)[] }[]} read
 * @returns {{ closed: Map<string, Set<number | string>>, unknown: string[] }}
 */
export function closedTickets(read) {
  const open = new Map(read.map((r) => [r.repo, r.open]));
  const unknown = new Set();
  const closed = new Map(read.map(({ repo, named }) => [repo, new Set(named.filter((d) => {
    if (typeof d === 'number') return !open.get(repo).has(d);
    const [other, number] = d.split('#');
    if (!open.has(other)) { unknown.add(d); return false; }
    return !open.get(other).has(Number(number));
  }))]));
  return { closed, unknown: [...unknown] };
}
