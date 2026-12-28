import type { Item, Kind } from '../api.ts';

// Searching, filtering and sorting the whole collection on the device.

export type Sort = 'added' | 'title' | 'released' | 'rating';

// By the key of a field, the values of which one has to be there.
export type Filters = Readonly<Record<string, readonly string[]>>;

export interface Question {
  query: string;
  kind: Kind | null;
  filters: Filters;
}

export const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const searchable = new WeakMap<Item, string>();

function searchTextOf(item: Item): string {
  let text = searchable.get(item);
  if (text === undefined) {
    const values = [...Object.values(item.details), ...Object.values(item.copy)].flat().filter((value) => typeof value === 'string');
    text = plain([item.title, item.barcode ?? '', ...values].join('\n'));
    searchable.set(item, text);
  }

  return text;
}

const preparedAtOnce = 150;

// Reads the words of every item before the first letter is typed, a little at a time, so nothing else has to wait. The
// returned function stops it.
export function prepareSearch(items: readonly Item[]): () => void {
  let next = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const step = () => {
    items.slice(next, next + preparedAtOnce).forEach(searchTextOf);
    next += preparedAtOnce;
    if (next < items.length) {
      timer = setTimeout(step, 16);
    }
  };
  timer = setTimeout(step, 300);
  return () => clearTimeout(timer);
}

export function valuesOf(item: Item, key: string): string[] {
  const value = item.details[key] ?? item.copy[key];
  return value === undefined ? [] : Array.isArray(value) ? value : [String(value)];
}

const matches = (item: Item, words: string[], filters: [string, readonly string[]][]): boolean =>
  words.every((word) => searchTextOf(item).includes(word)) && filters.every(([key, wanted]) => valuesOf(item, key).some((value) => wanted.includes(value)));

export function browse(items: readonly Item[], { query, kind, filters }: Question): Item[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const active = Object.entries(filters).filter(([, wanted]) => wanted.length > 0);
  return items.filter((item) => (kind === null || item.kind === kind) && matches(item, words, active));
}

const article = /^(the|a|an|de|het|een)\s+(?=\S)/i;

export const sortTitleOf = (title: string): string => title.replace(article, '');

// What is not known goes last, whichever way the rest is sorted.
const compareUnknownLast = <T>(left: T | undefined, right: T | undefined, compare: (left: T, right: T) => number): number =>
  left === undefined ? (right === undefined ? 0 : 1) : right === undefined ? -1 : compare(left, right);

export function sortItems(items: readonly Item[], sort: Sort, language: string): Item[] {
  const collator = new Intl.Collator(language, { numeric: true, sensitivity: 'base' });
  const titles = new Map(items.map((item) => [item, sortTitleOf(item.title)]));
  const byTitle = (left: Item, right: Item) => collator.compare(titles.get(left) ?? '', titles.get(right) ?? '');
  const order: Record<Sort, (left: Item, right: Item) => number> = {
    added: (left, right) => Date.parse(right.addedAt) - Date.parse(left.addedAt),
    title: byTitle,
    released: (left, right) => compareUnknownLast(valuesOf(left, 'releaseDate')[0], valuesOf(right, 'releaseDate')[0], (a, b) => b.localeCompare(a)) || byTitle(left, right),
    rating: (left, right) => compareUnknownLast(valuesOf(left, 'rating')[0], valuesOf(right, 'rating')[0], (a, b) => Number(b) - Number(a)) || byTitle(left, right),
  };
  return items.toSorted(order[sort]);
}

export interface Option {
  value: string;
  count: number;
}

// The values that a field has in these items, the most used one first.
export function optionsOf(items: readonly Item[], key: string): Option[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const value of valuesOf(item, key)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }

  return [...counts].map(([value, count]) => ({ value, count })).sort((left, right) => right.count - left.count || left.value.localeCompare(right.value, undefined, { numeric: true }));
}
