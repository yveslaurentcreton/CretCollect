import { useId, useRef, useState } from 'react';
import { enterCodes } from '../actions';
import { looksLikeBarcode, readBarcode } from '../barcode';
import { usePreferences } from '../preferences';
import { signalNew } from '../scanner/signals';
import { useTexts } from '../texts';
import { enterScan } from './scan';

interface CodeBoxProps {
  // For a box that opens on its own: whoever opened it wants to write.
  isFirst?: boolean;
  onEntered?: () => void;
}

// A box for what is typed or pasted: one code or title, or several with one on each line.
export function CodeBox({ isFirst = false, onEntered }: CodeBoxProps) {
  const t = useTexts();
  const { scanKind } = usePreferences();
  const [text, setText] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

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
      enterScan(only);
    } else {
      enterCodes(lines, scanKind);
      signalNew();
    }

    setText('');
    box.current?.focus();
    onEntered?.();
  };
  return (
    <form
      className="code-box"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <label htmlFor={id}>{t.typeLabel}</label>
      <textarea
        id={id}
        ref={box}
        className="box"
        rows={Math.min(8, Math.max(1, text.split('\n').length))}
        value={text}
        autoFocus={isFirst}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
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
      <button type="submit" className="main" disabled={lines.length === 0}>
        {t.typeAdd(lines.length)}
      </button>
      <p className={isWrong ? 'error' : 'quiet-text'}>{isWrong ? t.wrongBarcode : t.typeHint}</p>
    </form>
  );
}
