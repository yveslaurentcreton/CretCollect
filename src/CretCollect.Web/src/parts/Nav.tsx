import type { ReactNode } from 'react';
import { goBack } from '../router';
import { Icon } from './Icon';

interface NavProps {
  // The screen above this one, and its name.
  above: string;
  name: string;
  children?: ReactNode;
}

// The top of a screen that stands above another: the way back, and what can be done here.
export function Nav({ above, name, children }: NavProps) {
  return (
    <header className="nav">
      <button type="button" className="back" onClick={() => goBack(above)}>
        <Icon name="back" />
        {name}
      </button>
      {children}
    </header>
  );
}
