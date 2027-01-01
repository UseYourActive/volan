import { todayThere } from './common.mjs';
import { KINDS } from './papers.mjs';

/** The current papers of all cars in use, what ends first on top, and for each car the kinds without any paper. It knows no parts of a paper. */
export function deadlinesOf(mine) {
  const papers = mine.flatMap(({ car, papers: his }) => KINDS.flatMap((kind) => {
    const ofKind = his.filter((p) => p.kind === kind);
    if (!ofKind.length) return [];
    const { paperId, validUntil } = ofKind.reduce((last, p) => (p.validUntil >= last.validUntil ? p : last));
    return [{ carId: car.carId, carName: car.name, paperId, kind, validUntil, dueOn: validUntil, reason: 'END', daysLeft: Math.round((Date.parse(validUntil) - Date.parse(todayThere())) / 86_400_000) }];
  }));
  return {
    papers: papers.sort((a, b) => a.validUntil.localeCompare(b.validUntil)).slice(0, 100),
    cars: mine.map(({ car, papers: his }) => ({ carId: car.carId, name: car.name, missing: KINDS.filter((kind) => !his.some((p) => p.kind === kind)) })).reverse(),
  };
}
