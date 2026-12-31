/**
 * What was typed as a whole number of its smallest parts: "45,5" with three places is 45500. A comma and a point both
 * separate the parts, spaces do not count. Undefined when it is no number, or has more places than there are parts.
 * It is put together from the digits and never multiplied, because 1.005 * 1000 is not 1005.
 */
export function partsOf(text: string, places: number): number | undefined {
  const [, whole, parts = ''] = /^(\d+)(?:[.,](\d+))?$/.exec(text.replace(/\s/g, '')) ?? [];
  return whole === undefined || parts.length > places ? undefined : Number(whole + parts.padEnd(places, '0'));
}
