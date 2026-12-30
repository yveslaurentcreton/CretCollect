import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Kind } from '../api';
import { Icon } from '../parts/Icon';
import { readPhoto } from '../scanner/reader';
import { useCamera } from '../scanner/useCamera';
import { useTexts } from '../texts';
import { showToast } from '../toasts';
import { KindPick } from './KindPick';
import { enterScan, type Outcome } from './scan';

// What the camera sees. Every barcode that is held before it goes into the queue.
export function Lens({ kind, isResting }: { kind: Kind | null; isResting: boolean }) {
  const t = useTexts();
  const frame = useRef<HTMLDivElement>(null);
  const isInSight = useIsInSight(frame);
  const [last, setLast] = useState<{ number: number; outcome: Outcome } | null>(null);
  const read = (code: string) => {
    const outcome = enterScan(code);
    setLast((previous) => ({ number: (previous?.number ?? 0) + 1, outcome }));
  };

  // Whoever is further down in the queue is not aiming at anything.
  const { attach, isRunning, problem, hasLight, isLightOn, toggleLight, hasOthers, switchCamera } = useCamera(read, isResting || !isInSight);
  return (
    <div ref={frame} className="lens">
      <video ref={attach} playsInline muted autoPlay aria-hidden="true" hidden={problem !== null} />
      {problem === null ? (
        <>
          <i className="laser" key={last?.number ?? 0} data-hit={last?.outcome} />
          {last === null && <p>{isRunning ? t.pointAtBarcode : t.startingCamera}</p>}
        </>
      ) : (
        <div className="no-camera">
          <p>{t.camera[problem]}</p>
          <PhotoButton onCodes={(codes) => codes.forEach(read)} />
        </div>
      )}
      <div className="on-lens">
        <KindPick kind={kind} />
        {hasOthers && (
          <button type="button" className="square" aria-label={t.otherCamera} title={t.otherCamera} onClick={switchCamera}>
            <Icon name="turn" />
          </button>
        )}
        {hasLight && (
          <button type="button" className="square" aria-label={t.light} title={t.light} aria-pressed={isLightOn} onClick={toggleLight}>
            <Icon name="light" />
          </button>
        )}
      </div>
    </div>
  );
}

function useIsInSight(element: React.RefObject<HTMLElement | null>): boolean {
  const [isInSight, setIsInSight] = useState(true);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setIsInSight(entry?.isIntersecting ?? true), { threshold: 0.3 });
    if (element.current !== null) {
      observer.observe(element.current);
    }

    return () => observer.disconnect();
  }, [element]);
  return isInSight;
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
    <label className="button main slim" aria-busy={isBusy}>
      <Icon name="camera" />
      {t.photoOfBarcode}
      <input type="file" accept="image/*" capture="environment" disabled={isBusy} onChange={(event) => void read(event)} />
    </label>
  );
}
