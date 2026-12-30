import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useTexts } from '../texts';
import { Icon } from './Icon';

interface SheetProps {
  title: string;
  onClose: () => void;
  // Below what was pressed, on a larger screen. Otherwise in the middle.
  place?: { x: number; y: number };
  children: ReactNode;
}

// Comes up from the end of a phone, and stands in the middle of a larger screen. The browser's own dialog keeps the focus
// inside and closes on Escape or on the back gesture.
export function Sheet({ title, onClose, place, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const t = useTexts();
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={place ? 'sheet near' : 'sheet'} style={place && ({ '--x': `${place.x}px`, '--y': `${place.y}px` } as CSSProperties)} aria-label={title} onClose={onClose} onClick={(event) => event.target === dialog.current && dialog.current?.close()}>
      <div className="sheet-body">
        <header>
          <h2>{title}</h2>
          <button type="button" className="tool square" aria-label={t.close} onClick={() => dialog.current?.close()}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
