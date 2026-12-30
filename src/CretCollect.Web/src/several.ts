import type { FieldValue, FieldValues, Item, Kind, OneOfSeveral } from './api.ts';
import type { Changes, Field } from './fields.ts';

// Changing several items at once: what they have in common, and what a change of all of them means for each one.

export type Part = 'details' | 'copy';
export type ChangesOfAll = Readonly<Record<Part, Changes>>;

// The fields that mean the same for all of them. Whether something is played does not say that a book is read.
export function fieldsOfAll(items: readonly Item[], fieldsOf: (kind: Kind) => Field[]): Field[] {
  const [first = [], ...others] = [...new Set(items.map(({ kind }) => kind))].map(fieldsOf);
  return first.filter((field) => others.every((fields) => fields.includes(field)));
}

export interface Shared {
  // What all of them have. Of a list, what stands in every one.
  value: FieldValue | undefined;
  // Whether they differ beyond that.
  isMixed: boolean;
}

const listOf = (value: FieldValue | null | undefined): string[] => (Array.isArray(value) ? value : []);

export function sharedOf(items: readonly Item[], part: Part, key: string): Shared {
  const values = items.map((item) => (item[part] as FieldValues)[key]);
  const [first] = values;
  if (!values.some(Array.isArray)) {
    const isMixed = values.some((value) => value !== first);
    return { value: isMixed ? undefined : first, isMixed };
  }

  const lists = values.map(listOf);
  const common = listOf(first).filter((text) => lists.every((list) => list.includes(text)));
  return { value: common.length === 0 ? undefined : common, isMixed: lists.some((list) => list.length > common.length) };
}

// Of a list only what was added or taken away changes, because the rest of it may differ from item to item.
function valueAfter(own: FieldValue | undefined, shared: FieldValue | undefined, changed: FieldValue | null): FieldValue | null {
  if (!Array.isArray(shared) && !Array.isArray(changed)) {
    return changed;
  }

  const wanted = listOf(changed);
  const kept = listOf(own).filter((text) => wanted.includes(text) || !listOf(shared).includes(text));
  const list = [...kept, ...wanted.filter((text) => !kept.includes(text))];
  return list.length === 0 ? null : list;
}

const mapEach = (items: readonly Item[], changes: ChangesOfAll, valueOf: (item: Item, part: Part, key: string, changed: FieldValue | null) => FieldValue | null): OneOfSeveral[] => {
  const mapPart = (item: Item, part: Part) => Object.fromEntries(Object.entries(changes[part]).map(([key, changed]) => [key, valueOf(item, part, key, changed)]));
  return items.map((item) => ({ id: item.id, details: mapPart(item, 'details'), copy: mapPart(item, 'copy') }));
};

export function changeEach(items: readonly Item[], changes: ChangesOfAll): OneOfSeveral[] {
  const shared = new Map((['details', 'copy'] as const).flatMap((part) => Object.keys(changes[part]).map((key) => [`${part}.${key}`, sharedOf(items, part, key).value])));
  return mapEach(items, changes, (item, part, key, changed) => valueAfter(item[part][key], shared.get(`${part}.${key}`), changed));
}

// What each of them has now where that changes, to go back to it.
export const keepEach = (items: readonly Item[], changes: ChangesOfAll): OneOfSeveral[] => mapEach(items, changes, (item, part, key) => item[part][key] ?? null);
