import { useRef } from 'react';
import { prepareSound } from '../scanner/signals';
import { useStore } from '../store/store';
import { useTexts } from '../texts';
import { Badge } from './Badge';
import { Duo } from './Duo';
import { Icon } from './Icon';
import { Link } from './Link';
import { useGlide } from './useGlide';

// Where one can go. On a phone a bar at its end that rises around what one does most; on a larger screen it floats over the
// covers, and the settings stand at the top.
export function Bar({ section }: { section: string }) {
  const t = useTexts();
  const waiting = useStore((state) => state.entries.length + state.outbox.length);
  const bar = useRef<HTMLElement>(null);
  const isHere = (name: string) => (section === name ? 'page' : undefined);
  useGlide(bar, section);
  return (
    <nav ref={bar} className="bar">
      <span className="hill" aria-hidden="true">
        <i />
        <svg viewBox="0 0 140 30">
          <path d="M0 29C17 29 26 26 31 16 36 6 46 0 60 0h20c14 0 24 6 29 16 5 10 14 13 31 13v1H0z" />
        </svg>
        <i />
      </span>
      <Link to="/" aria-current={isHere('')}>
        <i>
          <Duo of="all" />
        </i>
        {t.collection}
      </Link>
      <Link to="/add" className="add" aria-current={isHere('add')} onLeave={prepareSound}>
        <i>
          <Icon name="plus" />
        </i>
        {t.add}
        <Badge value={waiting} />
      </Link>
      <Link to="/settings" className="only-phone" aria-current={isHere('settings')}>
        <i>
          <Duo of="settings" />
        </i>
        {t.settings}
      </Link>
    </nav>
  );
}

// At the top of a larger screen. Pressing it there once more goes back to the collection.
export function Gear({ isHere }: { isHere: boolean }) {
  const t = useTexts();
  return (
    <Link to={isHere ? '/' : '/settings'} className="tool square gear" aria-label={t.settings} aria-current={isHere ? 'page' : undefined}>
      <Duo of="settings" />
    </Link>
  );
}
