import type { ReactNode } from 'react';

export interface Choice<T extends string> {
  value: T;
  name: ReactNode;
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
  return (
    <div className="choices" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="choice"
          aria-pressed={option.value === value}
          onClick={() => onChange(canClear && option.value === value ? null : option.value)}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}
