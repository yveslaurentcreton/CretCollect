import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { navigate } from '../router';

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  // Just before the next screen is drawn.
  onLeave?: () => void;
}

// A real link, so that it can be opened in another tab, that changes the screen without loading the page again.
export function Link({ to, onLeave, ...rest }: LinkProps) {
  const onClick = (event: MouseEvent) => {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      onLeave?.();
      navigate(to);
    }
  };
  return <a href={to} onClick={onClick} {...rest} />;
}
