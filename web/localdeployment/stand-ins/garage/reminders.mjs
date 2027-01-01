import { randomUUID } from 'node:crypto';
import { ok, problem } from './common.mjs';
import { soonestFirst } from './deadlines.mjs';

/** How many days before a deadline there is a reminder, the last one first. */
const STEPS = [1, 7, 30];
/** A deadline that passed longer ago gets none any more. */
const LATE = -30;

/** The reminders of everybody. The service makes them every hour; here one is there as soon as somebody asks. */
export function reminders() {
  const made = new Map(); // by the paper, its deadline and the step

  function of(owner, mine) {
    return soonestFirst(mine).flatMap((deadline) => {
      const step = STEPS.find((days) => deadline.daysLeft <= days);
      if (!step || deadline.daysLeft < LATE) return [];
      const key = [deadline.paperId, deadline.reason, deadline.dueOn, step].join(' ');
      if (!made.has(key)) made.set(key, { reminderId: randomUUID(), owner, seen: false });
      const { reminderId, seen } = made.get(key);
      return seen ? [] : [{ reminderId, ...deadline }];
    });
  }

  /** Answers a call to /reminders, and nothing for any other path. `mine` are the cars of the owner in use. */
  return (method, path, owner, mine) => {
    if (path === '/garage/v1/reminders') return method === 'GET' ? ok({ reminders: of(owner, mine) }) : problem(405, 'HTTP_405');
    const [, id] = /^\/garage\/v1\/reminders\/([^/]+)\/seen$/.exec(path) ?? [];
    if (!id) return undefined;
    if (method !== 'PUT') return problem(405, 'HTTP_405');
    const reminder = [...made.values()].find((one) => one.reminderId === id && one.owner === owner);
    if (!reminder) return problem(404, 'REMINDER_NOT_FOUND');
    reminder.seen = true;
    return { status: 204, body: undefined };
  };
}
