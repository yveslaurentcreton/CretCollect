import type { ReactNode } from 'react';
import type { FieldValue, FieldValues } from '../api';
import { showBarcode } from '../barcode';
import type { Field } from '../fields';
import { useLanguage, useTexts } from '../texts';
import { showValue } from './Fields';
import { Icon } from './Icon';

interface FactsProps {
  fields: Field[];
  values: FieldValues;
  barcode?: string | null;
}

// Longer than this takes the whole width.
const short = 24;

// Everything that is known, to read. What is not filled in stays out, because an empty line says nothing.
export function Facts({ fields, values, barcode }: FactsProps) {
  const t = useTexts();
  const language = useLanguage();
  const known = fields.flatMap((field) => {
    const value = values[field.key];
    return value === undefined ? [] : [{ field, value, text: showValue(field, value, language) }];
  });
  return (
    <dl className="facts">
      {known.map(({ field, value, text }) => (
        <Fact key={field.key} name={field.name[language]} isLong={text.length > short || field.form === 'longText'}>
          {field.form === 'rating' ? <Stars count={value} /> : text}
        </Fact>
      ))}
      {barcode && (
        <Fact name={t.barcode}>
          <span className="digits">{showBarcode(barcode)}</span>
        </Fact>
      )}
    </dl>
  );
}

function Fact({ name, isLong = false, children }: { name: string; isLong?: boolean; children: ReactNode }) {
  return (
    <div className={isLong ? 'long' : undefined}>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Stars({ count }: { count: FieldValue }) {
  const t = useTexts();
  return (
    <span className="stars" role="img" aria-label={t.stars(Number(count))}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} data-on={star <= Number(count) || undefined}>
          <Icon name="star" isSmall />
        </span>
      ))}
    </span>
  );
}
