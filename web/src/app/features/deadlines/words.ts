import type { Deadline } from '../../core/api/api';
import type { Texts } from '../../core/texts/en';

/** What ends in so many days, or has ended, stands out. */
export const SOON = 30;

/** How far away a deadline is, such as "Soon, in 12 days". */
export function wordsFor(texts: Texts, { daysLeft, reason }: Pick<Deadline, 'daysLeft' | 'reason'>): string {
  const { ended, soon, later, payment } = texts.deadlines;
  if (daysLeft < 0) return reason === 'PAYMENT' ? payment.overdue(-daysLeft) : ended(-daysLeft);
  return daysLeft <= SOON ? soon(daysLeft) : later(daysLeft);
}
