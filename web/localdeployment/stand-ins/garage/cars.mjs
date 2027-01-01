// The cars of the played garage as they are at the start, and what a person may say about one.

/** Made up; the plates belong to no country. */
export const NAMES = ['Family car', 'Old van for the garden and everything that does not fit in it', 'Trailer', 'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkwagens'];

export const FUELS = ['PETROL', 'DIESEL', 'LPG', 'CNG', 'ELECTRIC'];

/** The trailer has only a name, like every car from before the other fields. The first car has a make from before the lists. */
export const details = (i) => (i % 4 === 2
  ? { name: NAMES[(45 - i - 1) % NAMES.length] }
  : { name: NAMES[(45 - i - 1) % NAMES.length], plate: `TEST ${String(i + 1).padStart(3, '0')}`, ...(i ? { makeKey: 'toyota', make: 'Toyota', modelKey: 'corolla', model: 'Corolla' } : { make: 'Toyotta' }), year: 2015, fuel: FUELS[i % FUELS.length] });

/** What a person says about a car as the service keeps it, or null when it breaks the contract. */
export function readCar(body) {
  const { name, plate = '', makeKey = '', make = '', modelKey = '', model = '', year, fuel } = JSON.parse(body);
  if (!name?.trim() || name.length > 60 || plate.length > 12) return null;
  if ([makeKey, make, modelKey, model].some((text) => text.length > 40)) return null;
  if (year !== undefined && !(year >= 1900 && year <= new Date().getUTCFullYear() + 1)) return null;
  if (fuel !== undefined && !FUELS.includes(fuel)) return null;
  const said = { name, plate: plate.trim().toUpperCase(), makeKey: makeKey.trim(), make: make.trim(), modelKey: modelKey.trim(), model: model.trim(), year, fuel };
  return Object.fromEntries(Object.entries(said).filter(([, value]) => value));
}
