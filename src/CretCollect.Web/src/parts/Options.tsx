import type { ReactNode } from 'react';
import { Icon } from './Icon';

export interface OptionLine<T extends string> {
  value: T;
  name: string;
  icon?: ReactNode;
  // Beside the name, quietly.
  note?: ReactNode;
}

interface OptionsProps<T extends string> {
  label: string;
  options: readonly OptionLine<T>[];
  value: T | null;
  onPick: (value: T, button: HTMLButtonElement) => void;
  // Stands after the chosen one, instead of a check.
  mark?: ReactNode;
}

// One choice out of a few that need a line each.
export function Options<T extends string>({ label, options, value, onPick, mark }: OptionsProps<T>) {
  return (
    <div className="options" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={(event) => onPick(option.value, event.currentTarget)}>
          {option.icon}
          <span>
            {option.name}
            {option.note && <small> {option.note}</small>}
          </span>
          {option.value === value && (mark ?? <Icon name="check" isSmall />)}
        </button>
      ))}
    </div>
  );
}
