import type { ReactNode } from 'react';
import { Count } from './Count';

interface RowsProps {
  title?: string;
  count?: number;
  // In the heading, for all of them at once.
  action?: ReactNode;
  children: ReactNode;
}

// A sheet with a line for each thing on it.
export function Rows({ title, count, action, children }: RowsProps) {
  return (
    <section className="panel rows">
      {title !== undefined && (
        <header>
          <h2>
            {title}
            {count !== undefined && <Count value={count} />}
          </h2>
          {action}
        </header>
      )}
      <ul>{children}</ul>
    </section>
  );
}
