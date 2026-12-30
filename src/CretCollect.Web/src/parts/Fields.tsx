import { useState } from 'react';
import type { Disagreement, FieldValue, FieldValues, Kind } from '../api';
import { showBarcode } from '../barcode';
import { showDate } from '../dates';
import { copyOf, detailsOf, kinds, type Changes, type Field, type Language } from '../fields';
import { useIsWide } from '../screen';
import { getState } from '../store/store';
import { useLanguage, useTexts } from '../texts';
import { Duo } from './Duo';
import { FieldInput } from './FieldInput';
import { Icon } from './Icon';
import { OneOf } from './OneOf';
import { findAlone } from './pairs';

// What is filled in most stands in sight; the rest opens, or is there when it holds something.
export const usualFields: ReadonlySet<string> = new Set(['completeness', 'condition', 'location', 'progress', 'rating']);

interface CopyFieldsProps {
  kind: Kind;
  values: FieldValues;
  onChange: (change: Changes) => void;
  errors?: Readonly<Record<string, string[]>>;
  // Everything in sight from the start.
  isComplete?: boolean;
}

export function CopyFields({ kind, values, onChange, errors = {}, isComplete = false }: CopyFieldsProps) {
  const [isOpen, setIsOpen] = useState(isComplete);
  const t = useTexts();
  const fields = copyOf(kind);
  const shown = fields.filter(({ key }) => isOpen || usualFields.has(key) || values[key] !== undefined);
  const alone = findAlone(shown, useIsWide());
  return (
    <div className="fields">
      {shown.map((field) => (
        <FieldInput key={field.key} field={field} value={values[field.key]} onChange={(value) => onChange({ [field.key]: value })} error={errors[`copy.${field.key}`]?.[0]} isAlone={alone.has(field.key)} />
      ))}
      {shown.length < fields.length && (
        <button type="button" className="tool" onClick={() => setIsOpen(true)}>
          {t.more}
          <Icon name="down" isSmall />
        </button>
      )}
    </div>
  );
}

export interface ItemValues {
  kind: Kind;
  title: string;
  barcode: string;
  details: FieldValues;
}

interface DetailFieldsProps {
  values: ItemValues;
  onChange: (change: Partial<Omit<ItemValues, 'details'>> & { details?: Changes }) => void;
  disagreements?: Disagreement[];
  errors?: Readonly<Record<string, string[]>>;
}

// Stands after the others, and is as wide as a text.
const barcodeField: Field = { key: 'barcode', kinds: [], form: 'text', name: { en: '', nl: '' } };

export function DetailFields({ values, onChange, disagreements = [], errors = {} }: DetailFieldsProps) {
  const t = useTexts();
  const language = useLanguage();
  const fields = detailsOf(values.kind);
  const alone = findAlone([...fields, barcodeField], useIsWide());
  return (
    <div className="fields">
      <div className="field long">
        <label htmlFor="kind">{t.kind}</label>
        <OneOf id="kind" label={t.kind} options={kinds.map(({ key, name }) => ({ value: key, name: name[language], icon: <Duo of={key} /> }))} value={values.kind} onChange={(kind) => kind && onChange({ kind: kind as Kind })} />
      </div>
      <TitleInput key={values.title} value={values.title} onChange={(title) => onChange({ title })} error={errors.title?.[0]} />
      {fields.map((field) => (
        <FieldInput
          key={field.key}
          field={field}
          value={values.details[field.key]}
          onChange={(value) => onChange({ details: { [field.key]: value } })}
          offered={disagreements.find((disagreement) => disagreement.field === field.key)?.options.map(({ value }) => value) ?? []}
          error={errors[`details.${field.key}`]?.[0]}
          isAlone={alone.has(field.key)}
        />
      ))}
      <div className={alone.has(barcodeField.key) ? 'field long' : 'field'}>
        <label htmlFor="barcode">{t.barcode}</label>
        <input id="barcode" className="box" key={values.barcode} type="text" inputMode="numeric" autoComplete="off" aria-invalid={errors.barcode !== undefined} defaultValue={showBarcode(values.barcode)} onBlur={(event) => onChange({ barcode: event.target.value.trim() })} />
        {errors.barcode && <p className="error">{t.wrongBarcode}</p>}
      </div>
    </div>
  );
}

function TitleInput({ value, onChange, error }: { value: string; onChange: (title: string) => void; error: string | undefined }) {
  const t = useTexts();
  return (
    <div className="field long">
      <label htmlFor="title">{t.title}</label>
      <input id="title" className="box" type="text" autoComplete="off" enterKeyHint="done" defaultValue={value} aria-invalid={error !== undefined} onBlur={(event) => onChange(event.target.value.trim())} />
    </div>
  );
}

export function showValue(field: Field, value: FieldValue, language: Language): string {
  switch (field.form) {
    case 'date':
      return showDate(String(value), language);
    case 'choice':
      return field.choices?.find(({ key }) => key === value)?.name[language] ?? String(value);
    case 'price':
      return showPrice(Number(value), getState().about?.currency, language);
    default:
      return `${Array.isArray(value) ? value.join(', ') : value}${field.unit ? ` ${field.unit}` : ''}`;
  }
}

const showPrice = (price: number, currency: string | undefined, language: Language): string =>
  price.toLocaleString(language, currency === undefined ? { minimumFractionDigits: 2 } : { style: 'currency', currency });
