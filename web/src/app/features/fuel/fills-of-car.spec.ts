import { fill } from '../../../testing/server';
import type { Fill } from '../../core/api/api';
import { whyWithout } from './fills-of-car';

describe('whyWithout', () => {
  const full = (changes: Partial<Fill> = {}) => fill(changes);
  const part = (changes: Partial<Fill> = {}) => fill({ full: false, ...changes });
  const old = full({ odometerKm: 84000 });

  it.each<[string, Fill[], boolean]>([
    ['notFull', [part({ missedBefore: true }), old], true],
    ['missed', [full({ missedBefore: true }), old], true],
    ['missed', [full(), part({ missedBefore: true }), old], true],
    ['missed', [full(), part({ missedBefore: true })], false],
    ['noKilometres', [full(), part(), full()], true],
    ['firstTank', [full(), part()], true],
    ['firstCharge', [full({ fuel: 'ELECTRIC' })], true],
    ['unknown', [full(), part()], false],
    // Of the last full one and those before it nothing counts any more
    ['unknown', [full(), full({ odometerKm: 84000, missedBefore: true })], true],
    // Another fuel has a tank of its own
    ['firstTank', [full(), full({ fuel: 'LPG' }), part({ fuel: 'LPG', missedBefore: true })], true],
  ])('%s: %#', (why, fills, isAll) => expect(whyWithout(fills, 0, isAll)).toBe(why));
});
