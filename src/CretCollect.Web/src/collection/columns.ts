import type { Item, Kind } from '../api.ts';
import { isOrdinary } from '../editions.ts';
import { formatOf } from '../shelf/boxes.ts';

// What the table shows beside the title, in the order in which it stands there.
export const columns = ['format', 'maker', 'edition', 'genre', 'releaseDate', 'completeness', 'condition', 'location', 'rating', 'price', 'added'] as const;
export type Column = (typeof columns)[number];

// What makes it, by kind. The first one that is known counts.
const makers = ['artist', 'author', 'director', 'developer', 'brand'];

// The value of a field as separate texts.
export function valuesOf(item: Item, key: string): string[] {
  const value = item.details[key] ?? item.copy[key];
  return value === undefined ? [] : Array.isArray(value) ? value : [String(value)];
}

// The same for a column.
export function readColumn(item: Item, column: Column): string[] {
  switch (column) {
    case 'added':
      return [item.addedAt];
    case 'format':
      return [formatOf(item)].filter(Boolean);
    case 'maker':
      return makers.map((key) => valuesOf(item, key)).find((values) => values.length > 0) ?? [];
    case 'edition':
      return valuesOf(item, column).filter((edition) => !isOrdinary(edition));
    default:
      return valuesOf(item, column);
  }
}

// In points: on a phone, and on a larger screen. "Paperback", "Woonkamer", "€ 1.249,99" and "May 28, 2026" stay whole.
const widths: Record<Column, [small: number, large: number]> = {
  format: [60, 176],
  maker: [88, 160],
  edition: [84, 130],
  genre: [84, 130],
  releaseDate: [38, 48],
  completeness: [66, 88],
  condition: [66, 84],
  location: [68, 140],
  rating: [46, 48],
  price: [62, 78],
  added: [78, 106],
};

export const widthOf = (column: Column, isWide: boolean): number => widths[column][isWide ? 1 : 0];

export const betweenColumns = (isWide: boolean): number => (isWide ? 20 : 12);

const widthForTitle = (isWide: boolean): number => (isWide ? 280 : 174);

// More than this would part a title from the rest of its line.
const widestTitle = 560;

// How wide these columns are when the table has this width. What the title does not need is shared between them.
export function widthsOf(columns: readonly Column[], width: number, isWide: boolean): number[] {
  const own = columns.map((column) => widthOf(column, isWide));
  const taken = own.reduce((sum, one) => sum + one + betweenColumns(isWide), 0);
  const share = Math.max(0, width - taken - widestTitle) / own.length;
  return own.map((one) => Math.floor(one + share));
}

const wanted: Column[] = ['format', 'releaseDate', 'location', 'condition', 'rating', 'completeness', 'price', 'maker', 'edition', 'genre', 'added'];
const byMaker: Column[] = ['maker', 'releaseDate', ...wanted.filter((column) => column !== 'maker' && column !== 'releaseDate')];

// What fits, the most wanted ones first. What it is sorted by goes before all others, because its order would be a riddle
// otherwise; only the day of adding is the usual order. A column in which nothing is known stays out.
export function columnsThatFit(items: readonly Item[], kind: Kind | null, sortedBy: string, width: number, isWide: boolean): Column[] {
  const order = kind === 'music' || kind === 'book' || kind === 'other' ? byMaker : wanted;
  let room = width - widthForTitle(isWide);
  const chosen = new Set<Column>();
  const first = order.filter((column) => column === sortedBy && column !== 'added');
  for (const column of new Set([...first, ...order])) {
    const taken = widthOf(column, isWide) + betweenColumns(isWide);
    if (taken <= room && items.some((item) => readColumn(item, column).length > 0)) {
      chosen.add(column);
      room -= taken;
    }
  }

  return columns.filter((column) => chosen.has(column));
}
