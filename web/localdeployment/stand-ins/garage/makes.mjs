// The makes and models the played garage knows: a few of those in the real lists, with the same keys and names.
import { ok, problem } from './common.mjs';

const entry = (key, name, ...searchNames) => ({ key, name, searchNames });

/** In the order of their names, as the service answers them. The 2 Series Active Tourer has the longest name of the real lists. */
const MAKES = [
  [entry('audi', 'Audi', 'Ауди'), [entry('a3', 'A3'), entry('a4', 'A4')]],
  [entry('bmw', 'BMW', 'БМВ', 'Бемве'), [entry('2-series-active-tourer', '2 Series Active Tourer'), entry('3-series', '3 Series')]],
  [entry('mercedes-benz', 'Mercedes-Benz', 'Мерцедес-Бенц', 'Мерцедес', 'Mercedes', 'MB'), [entry('c-class', 'C-Class', 'C-Klasse', 'Ц класа')]],
  [entry('skoda', 'Škoda', 'Шкода'), [entry('octavia', 'Octavia', 'Октавия')]],
  [entry('tesla', 'Tesla', 'Тесла'), [entry('model-3', 'Model 3')]],
  [entry('toyota', 'Toyota', 'Тойота'), [entry('corolla', 'Corolla', 'Корола'), entry('yaris', 'Yaris', 'Ярис', 'Vitz')]],
  [entry('volkswagen', 'Volkswagen', 'Фолксваген', 'VW', 'ФВ'), [entry('golf', 'Golf', 'Голф')]],
];

const modelsOf = (makeKey) => MAKES.find(([make]) => make.key === makeKey)?.[1];

/** Capitals, marks on letters, spaces and hyphens do not count, as in NameComparisonBA of the service. */
const comparable = (name) => name.normalize('NFD').replace(/[\p{M}\p{Z}\s\p{Pd}]/gu, '').toLowerCase();

/** A key decides alone when there is one. */
const find = (list, key, name) => list.find((one) => (key ? one.key === key : [one.name, ...one.searchNames].some((n) => comparable(n) === comparable(name))));

/** Answers /garage/v1/makes and /garage/v1/makes/{makeKey}/models, and undefined for every other path. */
export function makesOf(method, path) {
  const match = /^\/garage\/v1\/makes(?:\/([^/]+)\/models)?$/.exec(path);
  if (!match) return undefined;
  if (method !== 'GET') return problem(405, 'HTTP_405');
  const makeKey = match[1];
  if (!makeKey) return ok({ makes: MAKES.map(([make]) => make) });
  const models = modelsOf(makeKey);
  return models ? ok({ models }) : problem(404, 'MAKE_NOT_FOUND');
}

/**
 * What a person says, with the keys and names of the lists. A text that the car has without a key may be repeated, the
 * model only with the same make.
 * @param {object} said as readCar answers it
 * @param {object} now the car, or nothing for a new one
 * @returns {{ said: object } | { refused: string }} refused holds the code
 */
export function fromLists(said, now = {}) {
  const { makeKey, make, modelKey, model, ...rest } = said;
  const result = { ...rest };
  if (makeKey || make) {
    const found = find(MAKES.map(([one]) => one), makeKey, make);
    if (found) Object.assign(result, { makeKey: found.key, make: found.name });
    else if (!makeKey && !now.makeKey && make === now.make) result.make = make;
    else return { refused: 'MAKE_NOT_IN_LIST' };
  }
  if (modelKey || model) {
    const found = result.makeKey && find(modelsOf(result.makeKey), modelKey, model);
    const sameMake = result.makeKey === now.makeKey && result.make === now.make;
    if (found) Object.assign(result, { modelKey: found.key, model: found.name });
    else if (!modelKey && !now.modelKey && model === now.model && sameMake) result.model = model;
    else return { refused: 'MODEL_NOT_OF_MAKE' };
  }
  return { said: result };
}
