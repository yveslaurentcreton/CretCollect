import type { Item, Kind } from '../api.ts';
import { readColumn, valuesOf, type Column } from './columns.ts';

// Searching, filtering and sorting the whole collection on the device.

export type Sort = 'title' | Column;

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

const matches = (item: Item, words: string[], filters: [string, readonly string[]][]): boolean =>
  words.every((word) => searchTextOf(item).includes(word)) && filters.every(([key, wanted]) => valuesOf(item, key).some((value) => wanted.includes(value)));

export function browse(items: readonly Item[], { query, kind, filters }: Question): Item[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const active = Object.entries(filters).filter(([, wanted]) => wanted.length > 0);
  return items.filter((item) => (kind === null || item.kind === kind) && matches(item, words, active));
}

const article = /^(the|a|an|de|het|een)\s+(?=\S)/i;

export const sortTitleOf = (title: string): string => title.replace(article, '');

// What someone wants to see first: the newest, the best and the dearest. Everything else goes from A to Z.
const largestFirst: ReadonlySet<Sort> = new Set(['added', 'releaseDate', 'rating', 'price']);

export const isDescending = (sort: Sort, isReversed: boolean): boolean => largestFirst.has(sort) !== isReversed;

type Compare = (left: string, right: string) => number;

const compareNumbers: Compare = (left, right) => Number(left) - Number(right);

// Dates stand with their year first.
const compareDates: Compare = (left, right) => (left < right ? -1 : left > right ? 1 : 0);

// The place of each of these when they are sorted. Comparing words takes long, and so it is done once for each.
function placesOf(texts: Iterable<string>, compare: Compare): Map<string, number> {
  const places = new Map<string, number>();
  let previous: string | undefined;
  for (const text of [...new Set(texts)].sort(compare)) {
    places.set(text, previous !== undefined && compare(previous, text) === 0 ? places.size - 1 : places.size);
    previous = text;
  }

  return places;
}

const compareWords = (language: string): Compare => new Intl.Collator(language, { numeric: true, sensitivity: 'base' }).compare;

const titlePlaces = new WeakMap<readonly Item[], { language: string; places: Map<string, number> }>();

function placesOfTitles(items: readonly Item[], language: string): Map<string, number> {
  const known = titlePlaces.get(items);
  if (known?.language === language) {
    return known.places;
  }

  const places = placesOf(items.map(({ title }) => sortTitleOf(title)), compareWords(language));
  titlePlaces.set(items, { language, places });
  return places;
}

// "ranks" gives the order of values that have one of their own, such as from as new to poor.
export function sortItems(items: readonly Item[], sort: Sort, language: string, isReversed = false, ranks: readonly string[] = []): Item[] {
  const titles = placesOfTitles(items, language);
  const values = new Map(items.map((item) => [item, sort === 'title' ? sortTitleOf(item.title) : readColumn(item, sort).join(', ')]));
  const compare = ranks.length > 0 ? (left: string, right: string) => ranks.indexOf(left) - ranks.indexOf(right) : sort === 'rating' || sort === 'price' ? compareNumbers : sort === 'added' || sort === 'releaseDate' ? compareDates : compareWords(language);
  const places = sort === 'title' ? titles : placesOf(values.values(), compare);
  const direction = isDescending(sort, isReversed) ? -1 : 1;
  const sorted = items.map((item) => {
    const value = values.get(item) ?? '';
    return { item, isUnknown: value === '', place: direction * (places.get(value) ?? 0), title: titles.get(sortTitleOf(item.title)) ?? 0 };
  });

  // What is not known goes last, whichever way the rest is sorted, and equal ones stand by title.
  sorted.sort((left, right) => Number(left.isUnknown) - Number(right.isUnknown) || (left.isUnknown ? 0 : left.place - right.place) || left.title - right.title);
  return sorted.map(({ item }) => item);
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
