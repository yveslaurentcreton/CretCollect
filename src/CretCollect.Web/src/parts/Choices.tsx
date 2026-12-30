import { useRef } from 'react';
import { columnsOnPhone } from './columnsOnPhone';
import { useGlide } from './useGlide';

export interface Choice<T extends string> {
  value: T;
  name: string;
}

interface ChoicesProps<T extends string> {
  label: string;
  options: Choice<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  // Whether pressing the chosen one again chooses nothing.
  canClear?: boolean;
}

// One choice out of a few, all in sight.
export function Choices<T extends string>({ label, options, value, onChange, canClear = false }: ChoicesProps<T>) {
  const row = useRef<HTMLDivElement>(null);
  useGlide(row, value);
  return (
    <div ref={row} className="choices" role="group" aria-label={label} data-columns={columnsOnPhone(options.map(({ name }) => name)) ?? undefined}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(canClear && option.value === value ? null : option.value)}>
          {option.name}
        </button>
      ))}
    </div>
  );
}
