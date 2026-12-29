import { useState, type ReactNode } from 'react';
import { useIsWide } from '../screen';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

interface PickProps<T extends string> {
  // What is chosen, such as "Sort by".
  label: string;
  options: { value: T; name: string }[];
  value: T;
  onChange: (value: T) => void;
  // Stands after the chosen one.
  children?: ReactNode;
}

// One choice out of several that would take too much room. A browser draws a list of its own for this, on every phone
// another one and none like this app.
export function Pick<T extends string>({ label, options, value, onChange, children }: PickProps<T>) {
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
        {chosen?.name}
        {children ?? <Icon name="down" />}
      </button>
      {place && (
        <Sheet title={label} onClose={() => setPlace(null)} {...(isWide && { place })}>
          <div className="options">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={option.value === value}
                onClick={(event) => {
                  event.currentTarget.closest('dialog')?.close();
                  onChange(option.value);
                }}
              >
                {option.name}
                {option.value === value && children}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
