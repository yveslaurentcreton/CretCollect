import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { enterCode, enterCodes, findKnown } from '../actions';
import type { Item, Kind } from '../api';
import { looksLikeBarcode, readBarcode, showBarcode } from '../barcode';
import { kinds, withChanges } from '../fields';
import { Count } from '../parts/Count';
import { Cover } from '../parts/Cover';
import { CopyFields } from '../parts/Fields';
import { anyFrame } from '../parts/fit';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Sheet } from '../parts/Sheet';
import { prefer, usePreferences } from '../preferences';
import { readPhoto } from '../scanner/reader';
import { signalKnown, signalNew } from '../scanner/signals';
import { useCamera } from '../scanner/useCamera';
import { useStore } from '../store/store';
import { useLanguage, useSummaryOf, useTexts } from '../texts';
import { showToast } from '../toasts';
import { EntryCover, stateOf } from './QueueScreen';

// What was scanned since the screen opened, the last one first.
interface Scan {
  number: number;
  text: string;
  outcome: 'new' | 'owned' | 'queued';
  entryId?: string;
  item?: Item;
}

const remembered = 12;

export function ScanScreen() {
  const t = useTexts();
  const language = useLanguage();
  const { scanKind, scanCopy } = usePreferences();
  const [scans, setScans] = useState<Scan[]>([]);
  const [open, setOpen] = useState<'type' | 'forAll' | null>(null);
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
  const forAll = Object.keys(scanCopy).length;
  const last = scans[0];

  return (
    <div className="scan">
      <h1 className="visually-hidden">{t.scan}</h1>
      <div className="lens">
        <video ref={attach} playsInline muted autoPlay aria-hidden="true" hidden={problem !== null} />
        <div className="lens-tools">
          {hasLight && (
            <button type="button" aria-pressed={isLightOn} onClick={toggleLight}>
              {t.light}
            </button>
          )}
          {hasOthers && (
            <button type="button" onClick={switchCamera}>
              {t.otherCamera}
            </button>
          )}
        </div>
        {problem === null ? (
          <>
            <i className="laser" key={last?.number ?? 0} data-hit={last?.outcome} />
            {last === undefined && <p>{isRunning ? t.pointAtBarcode : t.startingCamera}</p>}
          </>
        ) : (
          <div className="no-camera">
            <p>{t.camera[problem]}</p>
            <PhotoButton onCodes={(codes) => codes.forEach((code) => add(code))} />
          </div>
        )}
      </div>
      <div className="found">
        <ul className="scans" aria-live="polite">
          {last === undefined && <li className="quiet-text">{t.scansHint}</li>}
          {scans.map((scan, index) => (
            <ScanRow key={scan.number} scan={scan} isLast={index === 0} onAnother={() => add(scan.text, true)} />
          ))}
        </ul>
        <div className="tools">
          <label className="pick">
            <span className="visually-hidden">{t.whatDoYouScan}</span>
            <select value={scanKind ?? ''} onChange={(event) => prefer({ scanKind: (event.target.value || null) as Kind | null })}>
              <option value="">{t.anything}</option>
              {kinds
                .filter(({ key }) => key !== 'other')
                .map(({ key, plural }) => (
                  <option key={key} value={key}>
                    {plural[language]}
                  </option>
                ))}
            </select>
            <Icon name="down" />
          </label>
          <button type="button" onClick={() => setOpen('forAll')}>
            {t.forAll}
            {forAll > 0 && <Count value={forAll} />}
          </button>
          <button type="button" onClick={() => setOpen('type')}>
            {t.type}
          </button>
        </div>
      </div>
      {open === 'type' && <TypeSheet onAdd={add} onClose={() => setOpen(null)} />}
      {open === 'forAll' && (
        <Sheet title={t.forAll} onClose={() => setOpen(null)}>
          <p className="quiet-text">{t.forAllHint}</p>
          <CopyFields kind={scanKind ?? 'other'} values={scanCopy} onChange={(change) => prefer({ scanCopy: withChanges(scanCopy, change) })} />
          <footer className="actions">
            <button type="button" onClick={() => prefer({ scanCopy: {} })}>
              {t.clearFilters}
            </button>
            <button type="button" className="main" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
              {t.done}
            </button>
          </footer>
        </Sheet>
      )}
    </div>
  );
}

// The last one in large, and the ones before it as a row of covers.
function ScanRow({ scan, isLast, onAnother }: { scan: Scan; isLast: boolean; onAnother: () => void }) {
  const t = useTexts();
  const summaryOf = useSummaryOf();
  const entry = useStore((state) => state.entries.find(({ id }) => id === scan.entryId));
  const { item, outcome, text } = scan;
  const barcode = readBarcode(text);
  const title = item?.title ?? entry?.proposal?.title;
  const known = item ?? entry?.proposal;
  const news = {
    new: entry === undefined ? t.addedToQueue : entry.state === 'ready' ? t.groups.ready : stateOf(entry, t) || t.addedToQueue,
    owned: [t.alreadyOwned, item?.copy.location].filter(Boolean).join(' · '),
    queued: t.alreadyQueued,
  }[outcome];
  return (
    <li className={isLast ? 'last' : undefined} data-outcome={outcome}>
      {item ? <Cover picture={item.picture} title={item.title} size="s" frame={anyFrame} /> : <EntryCover entry={entry} />}
      <span className="caption">
        <strong className={title ? undefined : 'digits'}>{title ?? (barcode === null ? text : showBarcode(barcode))}</strong>
        <small>{known && summaryOf(known)}</small>
        <small className="state">{outcome === 'new' ? news : <mark>{news}</mark>}</small>
        {isLast && outcome !== 'new' && (
          <button type="button" className="link" onClick={onAnother}>
            {t.addAnother}
          </button>
        )}
      </span>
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
      <div className="field long">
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
      <footer className="actions">
        <Link to="/add">{t.addByHand}</Link>
        <button type="button" className="main" disabled={lines.length === 0} onClick={send}>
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
    <label className="button main" aria-busy={isBusy}>
      {t.photoOfBarcode}
      <input type="file" accept="image/*" capture="environment" disabled={isBusy} onChange={(event) => void read(event)} />
    </label>
  );
}
