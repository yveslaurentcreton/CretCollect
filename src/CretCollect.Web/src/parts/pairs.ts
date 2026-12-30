import type { Field, FieldForm } from '../fields.ts';

// Two of these fit beside each other, also on a phone.
const short: ReadonlySet<FieldForm> = new Set(['text', 'number', 'date', 'price']);

// And of these on a larger screen.
const shortWhenWide: ReadonlySet<FieldForm> = new Set([...short, 'place', 'rating']);

// The fields that take the whole width: the long ones, and those that would have an empty place beside them.
export function findAlone(fields: readonly Field[], isWide: boolean): Set<string> {
  const forms = isWide ? shortWhenWide : short;
  const alone = new Set<string>();
  let isHalfway = false;
  fields.forEach((field, index) => {
    const next = fields[index + 1];
    if (!forms.has(field.form)) {
      isHalfway = false;
      alone.add(field.key);
    } else if (isHalfway) {
      isHalfway = false;
    } else if (next !== undefined && forms.has(next.form)) {
      isHalfway = true;
    } else {
      alone.add(field.key);
    }
  });
  return alone;
}
