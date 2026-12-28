import type { ReactNode } from 'react';

export interface Chip<T extends string> {
  value: T;
  name: ReactNode;
}

interface ChipsProps<T extends string> {
  label: string;
  options: Chip<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  // Whether pressing the chosen one again chooses nothing.
  canClear?: boolean;
}

// One choice out of a few, all in sight.
export function Chips<T extends string>({ label, options, value, onChange, canClear = false }: ChipsProps<T>) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="chip"
          aria-pressed={option.value === value}
          onClick={() => onChange(canClear && option.value === value ? null : option.value)}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}
