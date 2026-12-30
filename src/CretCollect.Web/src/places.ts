import type { Item } from './api.ts';

// The places to choose from: the ones that the user listed, and what items have beside those.

export interface Place {
  name: string;
  // How many items stand there.
  count: number;
}

export function placesOf(listed: readonly string[], items: readonly Item[], language: string): Place[] {
  const counts = new Map(listed.map((name) => [name, 0]));
  for (const { copy } of items) {
    if (typeof copy.location === 'string') {
      counts.set(copy.location, (counts.get(copy.location) ?? 0) + 1);
    }
  }

  const { compare } = new Intl.Collator(language, { numeric: true });
  return [...counts].map(([name, count]) => ({ name, count })).sort((left, right) => compare(left.name, right.name));
}

const simple = (name: string): string => name.trim().normalize('NFC').toLowerCase();

// "attic" is no other place than "Attic".
export const findPlace = (places: readonly Place[], name: string): Place | undefined => places.find((place) => place.name === name.trim()) ?? places.find((place) => simple(place.name) === simple(name));

// The ones that hold the most, in the order in which they stand.
export function fullest(places: readonly Place[], count: number): Place[] {
  const first = new Set(places.toSorted((left, right) => right.count - left.count).slice(0, count));
  return places.filter((place) => first.has(place));
}
