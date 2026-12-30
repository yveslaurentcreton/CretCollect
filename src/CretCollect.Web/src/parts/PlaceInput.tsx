import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { addPlace } from '../actions';
import { plain } from '../collection/browse';
import { findPlace, fullest } from '../places';
import { usePlaces } from '../store/usePlaces';
import { useTexts } from '../texts';
import { Icon } from './Icon';

interface PlaceInputProps {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}

// More than this would take half of a phone.
const atOnce = 12;

// One of the own places, or a new one. While someone writes, only those that fit are left, so nobody makes one twice.
export function PlaceInput({ label, value, onChange }: PlaceInputProps) {
  const t = useTexts();
  const places = usePlaces();
  const [hasAll, setHasAll] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const isWriting = typed !== null;

  // A place that was chosen a moment ago may not be in the list yet.
  const known = value === null || places.some(({ name }) => name === value) ? places : [...places, { name: value, count: 0 }];
  const few = hasAll || known.length <= atOnce ? known : known.filter((place) => place.name === value || fullest(known, atOnce).includes(place));
  const shown = isWriting ? known.filter(({ name }) => plain(name).includes(plain(typed.trim()))).slice(0, atOnce) : few;

  const write = () => {
    flushSync(() => setTyped(''));
    box.current?.focus();
  };
  const choose = (name: string | null) => {
    setTyped(null);
    onChange(name);
  };
  const finish = () => {
    if (typed === null || typed.trim() === '') {
      setTyped(null);
      return;
    }

    const place = findPlace(known, typed);
    if (place === undefined) {
      void addPlace(typed.trim());
    }

    choose(place?.name ?? typed.trim());
  };
  return (
    <div className="choices" role="group" aria-label={label}>
      {shown.map(({ name }) => (
        // Before the box loses the focus, which would make a place of what is written so far.
        <button key={name} type="button" className="choice" aria-pressed={name === value} onPointerDown={(event) => isWriting && event.preventDefault()} onClick={() => choose(name === value ? null : name)}>
          {name}
        </button>
      ))}
      {!isWriting && few.length < known.length && (
        <button type="button" className="choice" onClick={() => setHasAll(true)}>
          {t.more}
        </button>
      )}
      {isWriting ? (
        <input
          ref={box}
          type="text"
          className="choice"
          value={typed}
          placeholder={t.newPlace}
          aria-label={t.newPlace}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(event) => setTyped(event.target.value)}
          onBlur={finish}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              finish();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              setTyped(null);
            }
          }}
        />
      ) : (
        <button type="button" className="choice" onClick={write}>
          <Icon name="plus" />
          {t.newPlace}
        </button>
      )}
    </div>
  );
}
