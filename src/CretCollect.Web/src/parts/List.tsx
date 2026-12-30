import { useEffect, useRef, type ReactNode } from 'react';
import { wantsCalm } from '../router';
import { Icon } from './Icon';

export interface Option {
  value: string;
  name: string;
  icon?: ReactNode;
}

interface ListProps {
  id: string;
  label: string;
  options: readonly Option[];
  value: string | null;
  // The one that the arrow keys stand on.
  active: number;
  onPick: (value: string) => void;
  // Below the list, and always in sight.
  children?: ReactNode;
}

// What a box offers to choose from, on a sheet of its own below that box. The box keeps the focus.
export function List({ id, label, options, value, active, onPick, children }: ListProps) {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reveal = () => sheet.current && bringIntoSight(sheet.current);
    reveal();
    window.visualViewport?.addEventListener('resize', reveal);
    return () => window.visualViewport?.removeEventListener('resize', reveal);
  }, [options.length]);

  // Only the list itself follows the arrow keys. The page is on its way to the list still.
  useEffect(() => {
    const at = sheet.current?.querySelector<HTMLElement>('[data-active]');
    const list = at?.parentElement;
    if (at && list) {
      list.scrollTop = Math.min(Math.max(list.scrollTop, at.offsetTop + at.offsetHeight - list.clientHeight), at.offsetTop);
    }
  }, [active]);
  return (
    <div ref={sheet} className="offer">
      <ul id={id} role="listbox" aria-label={label}>
        {options.map((option, index) => (
          <li
            key={option.value}
            id={`${id}-${index}`}
            role="option"
            aria-selected={option.value === value}
            data-active={index === active || undefined}
            // Before the box loses the focus, which would close this list first.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => onPick(option.value)}
          >
            {option.icon}
            <span>{option.name}</span>
            {option.value === value && <Icon name="check" isSmall />}
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}

// Above the keyboard of a phone as well, which covers the end of the page without making it smaller.
function bringIntoSight(sheet: HTMLElement): void {
  const { visualViewport: seen, innerHeight } = window;
  const covered = seen === null ? 0 : Math.max(0, innerHeight - seen.height - seen.offsetTop);
  sheet.style.scrollMarginBottom = `${covered + 12}px`;
  sheet.toggleAttribute('data-tight', covered > 80);
  void sheet.scrollIntoView({ block: 'nearest', behavior: wantsCalm() ? 'instant' : 'smooth' });
}

// Where an arrow key leads to in a list, around its ends. Null for any other key.
export function stepIn(key: string, active: number, count: number): number | null {
  if (count === 0 || (key !== 'ArrowDown' && key !== 'ArrowUp')) {
    return null;
  }

  return key === 'ArrowDown' ? (active + 1) % count : (active <= 0 ? count : active) - 1;
}
