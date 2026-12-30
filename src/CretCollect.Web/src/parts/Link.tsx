import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { navigate } from '../router';

export interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  // In the place of the screen that is open, so that going back leads past both.
  isInstead?: boolean;
  // Just before the next screen is drawn. Whoever answers false stays.
  onLeave?: (event: MouseEvent) => unknown;
}

// A real link, so that it can be opened in another tab, that changes the screen without loading the page again.
export function Link({ to, isInstead = false, onLeave, ...rest }: LinkProps) {
  const onClick = (event: MouseEvent) => {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      if (onLeave?.(event) !== false) {
        navigate(to, { replace: isInstead });
      }
    }
  };
  return <a href={to} onClick={onClick} {...rest} />;
}
