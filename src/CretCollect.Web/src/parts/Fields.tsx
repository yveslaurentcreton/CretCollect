import { useState } from 'react';
import type { Disagreement, FieldValue, FieldValues, Kind } from '../api';
import { showBarcode } from '../barcode';
import { showDate } from '../dates';
import { copyOf, detailsOf, kinds, type Field, type Language } from '../fields';
import { useLanguage, useTexts } from '../texts';
import { Chips } from './Chips';
import { FieldInput } from './FieldInput';

export type Changes = Record<string, FieldValue | null>;

// What is filled in most stands in sight; the rest opens, or is there when it holds something.
const first = new Set(['completeness', 'condition', 'location', 'progress', 'rating']);

interface CopyFieldsProps {
  kind: Kind;
  values: FieldValues;
  onChange: (change: Changes) => void;
  errors?: Readonly<Record<string, string[]>>;
}

export function CopyFields({ kind, values, onChange, errors = {} }: CopyFieldsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const t = useTexts();
  const fields = copyOf(kind);
  const shown = fields.filter(({ key }) => isOpen || first.has(key) || values[key] !== undefined);
  return (
    <div className="fields">
      {shown.map((field) => (
        <FieldInput key={field.key} field={field} value={values[field.key]} onChange={(value) => onChange({ [field.key]: value })} error={errors[`copy.${field.key}`]?.[0]} />
      ))}
      {shown.length < fields.length && (
        <button type="button" className="quiet" onClick={() => setIsOpen(true)}>
          {t.more}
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

export function DetailFields({ values, onChange, disagreements = [], errors = {} }: DetailFieldsProps) {
  const t = useTexts();
  const language = useLanguage();
  return (
    <div className="fields">
      <div className="field">
        <span className="label">{t.kind}</span>
        <Chips label={t.kind} options={kinds.map(({ key, name }) => ({ value: key, name: name[language] }))} value={values.kind} onChange={(kind) => kind && onChange({ kind })} />
      </div>
      <TitleInput key={values.title} value={values.title} onChange={(title) => onChange({ title })} error={errors.title?.[0]} />
      {detailsOf(values.kind).map((field) => (
        <FieldInput
          key={field.key}
          field={field}
          value={values.details[field.key]}
          onChange={(value) => onChange({ details: { [field.key]: value } })}
          offered={disagreements.find((disagreement) => disagreement.field === field.key)?.options.map(({ value }) => value) ?? []}
          error={errors[`details.${field.key}`]?.[0]}
        />
      ))}
      <div className="field">
        <label htmlFor="barcode">{t.barcode}</label>
        <input id="barcode" key={values.barcode} type="text" inputMode="numeric" autoComplete="off" defaultValue={showBarcode(values.barcode)} onBlur={(event) => onChange({ barcode: event.target.value.trim() })} />
        {errors.barcode && <p className="error">{t.wrongBarcode}</p>}
      </div>
    </div>
  );
}

function TitleInput({ value, onChange, error }: { value: string; onChange: (title: string) => void; error: string | undefined }) {
  const t = useTexts();
  return (
    <div className="field">
      <label htmlFor="title">{t.title}</label>
      <input id="title" type="text" autoComplete="off" enterKeyHint="done" defaultValue={value} aria-invalid={error !== undefined} onBlur={(event) => onChange(event.target.value.trim())} />
    </div>
  );
}

export function showValue(field: Field, value: FieldValue, language: Language): string {
  switch (field.form) {
    case 'date':
      return showDate(String(value), language);
    case 'choice':
      return field.choices?.find(({ key }) => key === value)?.name[language] ?? String(value);
    default:
      return `${Array.isArray(value) ? value.join(', ') : value}${field.unit ? ` ${field.unit}` : ''}`;
  }
}

// Only what is known: an empty line says nothing.
export function DetailList({ kind, details, barcode }: { kind: Kind; details: FieldValues; barcode: string | null }) {
  const t = useTexts();
  const language = useLanguage();
  return (
    <dl className="details">
      {detailsOf(kind).map((field) => {
        const value = details[field.key];
        return value === undefined ? null : (
          <div key={field.key}>
            <dt>{field.name[language]}</dt>
            <dd>{showValue(field, value, language)}</dd>
          </div>
        );
      })}
      {barcode && (
        <div>
          <dt>{t.barcode}</dt>
          <dd className="digits">{showBarcode(barcode)}</dd>
        </div>
      )}
    </dl>
  );
}
