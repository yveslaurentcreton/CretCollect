import { useState, type ChangeEvent, type ReactNode } from 'react';
import { addPicture } from '../actions';
import type { Picture } from '../api';
import { useTexts } from '../texts';
import { Cover } from './Cover';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

interface CoverButtonProps {
  picture: Picture | null;
  onChoose: (picture: Picture | null) => void;
  // Beside the cover, above what changes it.
  children?: ReactNode;
}

// The cover of what is being changed. Pressing it offers another, and so does the button beside it.
export function CoverButton({ picture, onChoose, children }: CoverButtonProps) {
  const t = useTexts();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" className="cover-button" tabIndex={-1} aria-hidden="true" onClick={() => setIsOpen(true)}>
        {picture === null ? (
          <span className="cover place wanted">
            <Icon name="picture" />
          </span>
        ) : (
          <Cover picture={picture} title="" size="l" isMoving />
        )}
      </button>
      <div className="beside">
        {children}
        <button type="button" className="tool" onClick={() => setIsOpen(true)}>
          {picture === null ? t.chooseCover : t.changeCover}
        </button>
      </div>
      {isOpen && <CoverSheet hasPicture={picture !== null} onChoose={onChoose} onClose={() => setIsOpen(false)} />}
    </>
  );
}

interface CoverSheetProps {
  hasPicture: boolean;
  onChoose: (picture: Picture | null) => void;
  onClose: () => void;
}

// One's own photo or file as the cover, or none.
function CoverSheet({ hasPicture, onChoose, onClose }: CoverSheetProps) {
  const t = useTexts();
  const [isBusy, setIsBusy] = useState(false);
  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files ?? [];
    if (file === undefined) {
      return;
    }

    setIsBusy(true);
    const picture = await addPicture(await smaller(file));
    setIsBusy(false);
    if (picture !== null) {
      onChoose(picture);
      onClose();
    }
  };
  return (
    <Sheet title={t.cover} onClose={onClose}>
      <div className="options" aria-busy={isBusy}>
        <label className="button">
          <Icon name="camera" />
          {t.takePicture}
          <input type="file" accept="image/*" capture="environment" disabled={isBusy} onChange={(event) => void upload(event)} />
        </label>
        <label className="button">
          <Icon name="picture" />
          {t.choosePicture}
          <input type="file" accept="image/*" disabled={isBusy} onChange={(event) => void upload(event)} />
        </label>
        {hasPicture && (
          <button
            type="button"
            className="danger"
            disabled={isBusy}
            onClick={() => {
              onChoose(null);
              onClose();
            }}
          >
            <Icon name="trash" />
            {t.removeCover}
          </button>
        )}
      </div>
    </Sheet>
  );
}

const largest = 2_000;

// A photo of a phone is larger than any screen needs, and a slow connection would have to carry it.
async function smaller(file: File): Promise<Blob> {
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, largest / Math.max(picture.width, picture.height));
    if (scale === 1 && file.size < 3_000_000) {
      return file;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? file), 'image/jpeg', 0.88));
  } catch {
    // The service says whether it can read it.
    return file;
  }
}
