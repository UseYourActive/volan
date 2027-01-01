/** One thing of a list of the service: its key never changes, its names are what people look for. */
export interface Entry {
  key: string;
  name: string;
  searchNames: string[];
}

/** What is left of a name when capitals, marks on letters, spaces and hyphens do not count, as in the service. */
const comparable = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\p{M}\p{Z}\s\p{Pd}]/gu, '')
    .toLowerCase();

const namesOf = ({ name, searchNames }: Entry) => [name, ...searchNames].map(comparable);

/** The entries with a name that has this text in it. Those with a name that begins with it come first. */
export function search(entries: readonly Entry[], text: string): Entry[] {
  const wanted = comparable(text);
  const found = entries.filter((entry) => namesOf(entry).some((name) => name.includes(wanted)));
  const begins = (entry: Entry) => namesOf(entry).some((name) => name.startsWith(wanted));
  return [...found.filter(begins), ...found.filter((entry) => !begins(entry))];
}

/** The entry this text means, when it is exactly one. Its own name counts before a name others may have too. */
export function meant(entries: readonly Entry[], text: string): Entry | undefined {
  const wanted = comparable(text);
  const named = entries.filter(({ name }) => comparable(name) === wanted);
  const found = named.length ? named : entries.filter((entry) => namesOf(entry).includes(wanted));
  return found.length === 1 ? found[0] : undefined;
}
