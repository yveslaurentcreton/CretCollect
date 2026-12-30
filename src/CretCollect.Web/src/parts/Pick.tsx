import { useState, type ReactNode } from 'react';
import { useIsWide } from '../screen';
import { Icon } from './Icon';
import { Options, type OptionLine } from './Options';
import { Sheet } from './Sheet';

interface PickProps<T extends string> {
  // What is chosen, such as "Sort by".
  label: string;
  options: OptionLine<T>[];
  value: T;
  onChange: (value: T) => void;
  // Stands after the chosen one, instead of what says that it opens.
  mark?: ReactNode;
}

// One choice out of several that would take too much room. It opens where it stands, and from the end of a phone.
export function Pick<T extends string>({ label, options, value, onChange, mark }: PickProps<T>) {
  const [place, setPlace] = useState<{ x: number; y: number } | null>(null);
  const isWide = useIsWide();
  const chosen = options.find((option) => option.value === value);
  return (
    <>
      <button
        type="button"
        className="pick"
        aria-haspopup="dialog"
        aria-label={`${label}: ${chosen?.name}`}
        onClick={({ currentTarget }) => {
          const { left, bottom } = currentTarget.getBoundingClientRect();
          setPlace({ x: left, y: bottom });
        }}
      >
        {chosen?.icon}
        {chosen?.name}
        {mark ?? <Icon name="down" isSmall />}
      </button>
      {place && (
        <Sheet title={label} onClose={() => setPlace(null)} {...(isWide && { place })}>
          <Options
            label={label}
            options={options}
            value={value}
            mark={mark}
            onPick={(next, button) => {
              button.closest('dialog')?.close();
              onChange(next);
            }}
          />
        </Sheet>
      )}
    </>
  );
}
