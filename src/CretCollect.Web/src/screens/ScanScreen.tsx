import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { enterCode, enterCodes, findKnown } from '../actions';
import type { Item, Kind } from '../api';
import { looksLikeBarcode, readBarcode, showBarcode } from '../barcode';
import { kinds, summaryOf, withChanges } from '../fields';
import { Cover } from '../parts/Cover';
import { CopyFields } from '../parts/Fields';
import { anyFrame } from '../parts/fit';
import { Icon, iconOfKind } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Sheet } from '../parts/Sheet';
import { prefer, usePreferences } from '../preferences';
import { goBack } from '../router';
import { readPhoto } from '../scanner/reader';
import { signalKnown, signalNew } from '../scanner/signals';
import { useCamera } from '../scanner/useCamera';
import { useStore } from '../store/store';
import { useLanguage, useTexts } from '../texts';
import { showToast } from '../toasts';
import { stateOf } from './QueueScreen';

// What was scanned since the screen opened, the last one first.
interface Scan {
  number: number;
  text: string;
  outcome: 'new' | 'owned' | 'queued';
  entryId?: string;
  item?: Item;
}

const remembered = 30;

export function ScanScreen() {
  const t = useTexts();
  const language = useLanguage();
  const { scanKind, scanCopy, hasSound } = usePreferences();
  const [scans, setScans] = useState<Scan[]>([]);
  const [open, setOpen] = useState<'type' | 'shelf' | null>(null);
  const count = useStore((state) => state.entries.length + state.outbox.length);
  const number = useRef(0);

  const add = useCallback(
    (text: string, isAnother = false) => {
      const { item, queuedId } = findKnown(text);
      const outcome = isAnother ? 'new' : item ? 'owned' : queuedId ? 'queued' : 'new';
      number.current += 1;
      const scan: Scan = { number: number.current, text, outcome, ...(item && { item }), ...(queuedId && { entryId: queuedId }) };
      if (outcome === 'new') {
        scan.entryId = enterCode(text, scanKind).id;
        signalNew();
      } else {
        signalKnown();
      }

      setScans((previous) => [scan, ...previous.filter((other) => other.text !== text)].slice(0, remembered));
    },
    [scanKind],
  );
  const { attach, isRunning, problem, hasLight, isLightOn, toggleLight, hasOthers, switchCamera } = useCamera(add, open !== null);
  const shelf = Object.keys(scanCopy).length;

  return (
    <div className="scan" data-problem={problem ?? undefined}>
      <video ref={attach} playsInline muted autoPlay aria-hidden="true" />
      <header className="screen-top over">
        <button type="button" className="round" aria-label={t.close} onClick={() => goBack('/')}>
          <Icon name="close" />
        </button>
        <span className="spacer" />
        {hasLight && (
          <button type="button" className="round" aria-label={t.light} aria-pressed={isLightOn} onClick={toggleLight}>
            <Icon name="light" />
          </button>
        )}
        {hasOthers && (
          <button type="button" className="round" aria-label={t.otherCamera} onClick={switchCamera}>
            <Icon name="turn" />
          </button>
        )}
        <button type="button" className="round" aria-label={t.sound} aria-pressed={hasSound} onClick={() => prefer({ hasSound: !hasSound })}>
          <Icon name={hasSound ? 'sound' : 'silent'} />
        </button>
      </header>
      {problem === null ? (
        <div className="aim">
          <div className="frame" key={scans[0]?.number ?? 0} data-hit={scans[0]?.outcome}>
            <span />
          </div>
          <p>{isRunning ? t.pointAtBarcode : t.startingCamera}</p>
        </div>
      ) : (
        <div className="aim">
          <Icon name="camera" />
          <p>{t.camera[problem]}</p>
          <PhotoButton onCodes={(codes) => codes.forEach((code) => add(code))} />
        </div>
      )}
      <div className="scan-panel">
        <ul className="scans" aria-live="polite">
          {scans.length === 0 && <li className="quiet-text">{t.scansHint}</li>}
          {scans.slice(0, 3).map((scan) => (
            <ScanRow key={scan.number} scan={scan} onAnother={() => add(scan.text, true)} />
          ))}
        </ul>
        <div className="chips scrolling" role="group" aria-label={t.whatDoYouScan}>
          <button type="button" className="chip" aria-pressed={scanKind === null} onClick={() => prefer({ scanKind: null })}>
            {t.anything}
          </button>
          {kinds
            .filter(({ key }) => key !== 'other')
            .map(({ key, plural }) => (
              <button key={key} type="button" className="chip" aria-pressed={scanKind === key} onClick={() => prefer({ scanKind: key })}>
                <Icon name={key} />
                {plural[language]}
              </button>
            ))}
        </div>
        <div className="scan-actions">
          <button type="button" onClick={() => setOpen('type')}>
            <Icon name="keyboard" />
            {t.type}
          </button>
          <button type="button" onClick={() => setOpen('shelf')}>
            <Icon name="shelf" />
            {t.shelf}
            {shelf > 0 && <span className="badge">{shelf}</span>}
          </button>
          <Link to="/queue" className="button primary">
            {t.toQueue(count)}
          </Link>
        </div>
      </div>
      {open === 'type' && <TypeSheet onAdd={add} onClose={() => setOpen(null)} />}
      {open === 'shelf' && (
        <Sheet title={t.shelf} onClose={() => setOpen(null)}>
          <p className="quiet-text">{t.shelfHint}</p>
          <CopyFields kind={scanKind ?? 'other'} values={scanCopy} onChange={(change) => prefer({ scanCopy: withChanges(scanCopy, change) })} />
          <footer className="sheet-actions">
            <button type="button" onClick={() => prefer({ scanCopy: {} })}>
              {t.clearFilters}
            </button>
            <button type="button" className="primary" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
              {t.done}
            </button>
          </footer>
        </Sheet>
      )}
    </div>
  );
}

function ScanRow({ scan, onAnother }: { scan: Scan; onAnother: () => void }) {
  const t = useTexts();
  const entry = useStore((state) => state.entries.find(({ id }) => id === scan.entryId));
  const kind: Kind | null = scan.item?.kind ?? entry?.proposal?.kind ?? entry?.kind ?? null;
  const picture = scan.item?.picture ?? entry?.proposal?.pictures[0]?.picture ?? null;
  const barcode = readBarcode(scan.text);
  const title = scan.item?.title ?? entry?.proposal?.title;
  const news = {
    new: entry === undefined ? t.addedToQueue : entry.proposal && entry.state !== 'searching' ? summaryOf(entry.proposal.kind, entry.proposal.details, '') || t.addedToQueue : stateOf(entry, t) || t.addedToQueue,
    owned: [t.alreadyOwned, scan.item?.copy.location].filter(Boolean).join(' · '),
    queued: t.alreadyQueued,
  }[scan.outcome];
  return (
    <li data-outcome={scan.outcome}>
      <span className="thumb">
        {picture ? (
          <Cover picture={picture} kind={kind ?? 'other'} title="" size="s" frame={anyFrame} />
        ) : (
          <span className={scan.outcome === 'new' ? 'waiting-cover busy' : 'waiting-cover'}>
            <Icon name={iconOfKind(kind)} />
          </span>
        )}
      </span>
      <span className="caption">
        <strong className={title ? undefined : 'digits'}>{title ?? (barcode === null ? scan.text : showBarcode(barcode))}</strong>
        <small>{news}</small>
      </span>
      {scan.outcome !== 'new' && (
        <button type="button" onClick={onAnother}>
          {t.addAnother}
        </button>
      )}
    </li>
  );
}

function TypeSheet({ onAdd, onClose }: { onAdd: (text: string) => void; onClose: () => void }) {
  const t = useTexts();
  const { scanKind } = usePreferences();
  const [text, setText] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  useEffect(() => box.current?.focus(), []);

  const send = () => {
    const [only] = lines;
    if (only === undefined) {
      return;
    }

    if (lines.length === 1 && looksLikeBarcode(only) && readBarcode(only) === null) {
      setIsWrong(true);
      return;
    }

    if (lines.length === 1) {
      onAdd(only);
    } else {
      enterCodes(lines, scanKind);
      signalNew();
    }

    box.current?.closest('dialog')?.close();
  };
  return (
    <Sheet title={t.typeTitle} onClose={onClose}>
      <div className="field">
        <label htmlFor="codes">{t.typeLabel}</label>
        <textarea
          id="codes"
          ref={box}
          rows={Math.min(8, Math.max(2, lines.length + 1))}
          value={text}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={isWrong}
          onChange={(event) => {
            setText(event.target.value);
            setIsWrong(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && lines.length <= 1) {
              event.preventDefault();
              send();
            }
          }}
        />
        {isWrong ? <p className="error">{t.wrongBarcode}</p> : <p className="quiet-text">{t.typeHint}</p>}
      </div>
      <footer className="sheet-actions">
        <Link to="/add" className="button">
          {t.addByHand}
        </Link>
        <button type="button" className="primary" disabled={lines.length === 0} onClick={send}>
          {t.typeAdd(lines.length)}
        </button>
      </footer>
    </Sheet>
  );
}

// For a browser that gives no camera: the camera app of the phone does.
function PhotoButton({ onCodes }: { onCodes: (codes: string[]) => void }) {
  const t = useTexts();
  const [isBusy, setIsBusy] = useState(false);
  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const [photo] = event.target.files ?? [];
    event.target.value = '';
    if (photo === undefined) {
      return;
    }

    setIsBusy(true);
    const codes = await readPhoto(photo).catch(() => []);
    setIsBusy(false);
    if (codes.length === 0) {
      showToast({ text: t.noBarcodeInPhoto, isProblem: true });
    } else {
      onCodes(codes);
    }
  };
  return (
    <label className="button primary" aria-busy={isBusy}>
      <Icon name="camera" />
      {t.photoOfBarcode}
      <input type="file" accept="image/*" capture="environment" disabled={isBusy} onChange={(event) => void read(event)} />
    </label>
  );
}
