import { useState } from 'react';
import { CodeBox } from '../adding/CodeBox';
import { ForAllSheet } from '../adding/ForAllSheet';
import { KindPick } from '../adding/KindPick';
import { Lens } from '../adding/Lens';
import { Waiting } from '../adding/Waiting';
import { Badge } from '../parts/Badge';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Sheet } from '../parts/Sheet';
import { prefer, usePreferences } from '../preferences';
import { prepareSound } from '../scanner/signals';
import { useIsWide } from '../screen';
import { useTexts } from '../texts';

// The one place where things come in: what is scanned or typed at one side, and what comes of it at the other.
export function AddScreen() {
  const t = useTexts();
  const isWide = useIsWide();
  const { scanKind, scanCopy, hasCamera } = usePreferences();
  const [open, setOpen] = useState<'type' | 'forAll' | null>(null);
  const forAll = Object.keys(scanCopy).length;
  return (
    <div className="adding">
      <h1 className="title">{t.add}</h1>
      {isWide ? (
        <section className="panel ask">
          <h2>{t.whatDoYouHave}</h2>
          {hasCamera && <Lens kind={scanKind} isResting={open !== null} />}
          <CodeBox />
          <ul>
            {!hasCamera && (
              <li>
                <KindPick kind={scanKind} />
              </li>
            )}
            <li>
              <button
                type="button"
                onClick={() => {
                  prepareSound();
                  prefer({ hasCamera: !hasCamera });
                }}
              >
                <Icon name="camera" />
                {hasCamera ? t.closeCamera : t.openCamera}
              </button>
            </li>
            <li>
              <Link to="/add/new" className="button">
                <Icon name="pencil" />
                {t.addByHand}
              </Link>
            </li>
            <li>
              <button type="button" onClick={() => setOpen('forAll')}>
                <Icon name="sliders" />
                {t.forAll}
                <Badge value={forAll} />
              </button>
            </li>
          </ul>
        </section>
      ) : (
        <div className="scan">
          <Lens kind={scanKind} isResting={open !== null} />
          <div className="ways">
            <button type="button" className="tool" onClick={() => setOpen('type')}>
              {t.type}
            </button>
            <Link to="/add/new" className="tool">
              {t.addByHand}
            </Link>
            <button type="button" className="tool" onClick={() => setOpen('forAll')}>
              {t.forAll}
              <Badge value={forAll} />
            </button>
          </div>
        </div>
      )}
      <Waiting />
      {open === 'type' && (
        <Sheet title={t.typeTitle} onClose={() => setOpen(null)}>
          <CodeBox isFirst onEntered={() => setOpen(null)} />
        </Sheet>
      )}
      {open === 'forAll' && <ForAllSheet onClose={() => setOpen(null)} />}
    </div>
  );
}
