import { withChanges } from '../fields';
import { CopyFields } from '../parts/Fields';
import { Sheet } from '../parts/Sheet';
import { prefer, usePreferences } from '../preferences';
import { useTexts } from '../texts';

// What goes along with everything that is added now, such as the shelf that someone stands before.
export function ForAllSheet({ onClose }: { onClose: () => void }) {
  const t = useTexts();
  const { scanKind, scanCopy } = usePreferences();
  return (
    <Sheet title={t.forAll} onClose={onClose}>
      <p className="quiet-text">{t.forAllHint}</p>
      <CopyFields kind={scanKind ?? 'other'} values={scanCopy} onChange={(change) => prefer({ scanCopy: withChanges(scanCopy, change) })} />
      <footer className="actions">
        <button type="button" className="plain" onClick={() => prefer({ scanCopy: {} })}>
          {t.clearFilters}
        </button>
        <button type="button" className="main" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
          {t.done}
        </button>
      </footer>
    </Sheet>
  );
}
