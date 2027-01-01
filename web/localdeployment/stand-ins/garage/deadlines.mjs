import { todayThere } from './common.mjs';
import { KINDS } from './papers.mjs';

/** As the service: the parts that are not paid, also of an earlier paper, and the end of a current one, except of a tax with parts. */
function ofPaper({ paperId, kind, validUntil, insurance, tax }, current) {
  const { payments = [] } = insurance ?? tax ?? {};
  return [
    ...payments.filter(({ paid }) => !paid).map(({ dueOn }) => ({ paperId, kind, validUntil, dueOn, reason: 'PAYMENT' })),
    ...(current && !(kind === 'TAX' && payments.length) ? [{ paperId, kind, validUntil, dueOn: validUntil, reason: 'END' }] : []),
  ];
}

/** Every deadline of these cars, the soonest first. */
export function soonestFirst(mine) {
  return mine.flatMap(({ car, papers }) => KINDS.flatMap((kind) => {
    const ofKind = papers.filter((p) => p.kind === kind);
    if (!ofKind.length) return [];
    const current = ofKind.reduce((last, p) => (p.validUntil >= last.validUntil ? p : last));
    return ofKind.flatMap((p) => ofPaper(p, p === current)).map((found) => ({
      carId: car.carId, carName: car.name, ...found, daysLeft: Math.round((Date.parse(found.dueOn) - Date.parse(todayThere())) / 86_400_000),
    }));
  })).sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}

/** What ends next over all cars in use, and for each car the kinds without any paper. */
export function deadlinesOf(mine) {
  return {
    papers: soonestFirst(mine).slice(0, 100),
    cars: mine.map(({ car, papers: his }) => ({ carId: car.carId, name: car.name, missing: KINDS.filter((kind) => !his.some((p) => p.kind === kind)) })).reverse(),
  };
}
