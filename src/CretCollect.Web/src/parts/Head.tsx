import type { ReactNode } from 'react';
import { goBack } from '../router';
import { useTexts } from '../texts';
import { Icon } from './Icon';

interface HeadProps {
  // The screen above this one, and its name.
  above: string;
  name: string;
  title?: string | undefined;
  children?: ReactNode;
}

// The top of a screen that stands above another: the way back, what it is about, and what can be done here.
export function Head({ above, name, title, children }: HeadProps) {
  const t = useTexts();
  return (
    <header className="head">
      <button type="button" className="tool square" aria-label={t.backTo(name)} onClick={() => goBack(above)}>
        <Icon name="back" />
      </button>
      {title !== undefined && <h1>{title}</h1>}
      {children}
    </header>
  );
}
