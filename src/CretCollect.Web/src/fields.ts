import definitions from '../../CretCollect.Api/Collection/fields.json';
import type { FieldValue, FieldValues, Item, Kind } from './api';

// The fields, from the file that the service checks against.

export type Language = 'en' | 'nl';
export type Names = Readonly<Record<Language, string>>;
export type FieldForm = 'text' | 'longText' | 'list' | 'number' | 'date' | 'price' | 'choice' | 'rating';

export interface FieldChoice {
  key: string;
  name: Names;
}

export interface Field {
  key: string;
  kinds: Kind[];
  form: FieldForm;
  name: Names;
  unit?: string;
  suggestions?: string[];
  choices?: FieldChoice[];
  filter?: boolean;
  telling?: boolean;
}

interface KindDefinition {
  key: Kind;
  name: Names;
  plural: Names;
}

export const kinds = definitions.kinds as KindDefinition[];
const details = definitions.details as Field[];
const copy = definitions.copy as Field[];

const byKind = (fields: Field[]) => Object.fromEntries(kinds.map(({ key }) => [key, fields.filter((field) => field.kinds.includes(key))])) as Record<Kind, Field[]>;
const detailsByKind = byKind(details);
const copyByKind = byKind(copy);

export const detailsOf = (kind: Kind): Field[] => detailsByKind[kind];
export const copyOf = (kind: Kind): Field[] => copyByKind[kind];
export const kindOf = (kind: Kind): KindDefinition => kinds.find(({ key }) => key === kind) ?? { key: kind, name: { en: kind, nl: kind }, plural: { en: kind, nl: kind } };

export const isEmpty = (value: FieldValue | null | undefined): boolean => value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);

// What was filled in for one kind may not exist for the kind that was chosen after that.
export const only = <T>(fields: Field[], values: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(values).filter(([key]) => fields.some((field) => field.key === key)));

// Null for what was taken away.
export type Changes = Readonly<Record<string, FieldValue | null>>;

export const withChanges = (values: FieldValues, changes: Changes = {}): FieldValues =>
  Object.fromEntries(Object.entries({ ...values, ...changes }).filter((entry): entry is [string, FieldValue] => entry[1] !== null));

// The values of a field as separate texts, so a list and a single value can be handled alike.
export function textsOf(values: FieldValues, key: string): string[] {
  const value = values[key];
  return value === undefined ? [] : Array.isArray(value) ? value : [String(value)];
}

// What stands under the title: what tells this copy apart at a glance.
const summaries: Record<Kind, string[]> = {
  game: ['platform', 'edition'],
  film: ['medium', 'season', 'edition'],
  music: ['artist', 'medium'],
  book: ['author', 'series'],
  other: ['brand', 'edition'],
};

const ordinary = new Set(['Standard', 'Standard edition', '1st edition', 'First edition']);

export function summaryOf(kind: Kind, values: FieldValues, seasonName: string): string {
  return summaries[kind]
    .map((key) => {
      const text = textsOf(values, key).join(', ');
      return key === 'season' && text !== '' ? `${seasonName} ${text}` : text;
    })
    .filter((text) => text !== '' && !ordinary.has(text) && !ordinary.has(text.replace('Edition', 'edition')))
    .join(' · ');
}

export const summaryOfItem = (item: Item, seasonName: string): string => summaryOf(item.kind, item.details, seasonName);
