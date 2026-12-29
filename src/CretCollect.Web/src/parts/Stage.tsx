import { useLayoutEffect, useRef } from 'react';
import type { Item, Kind } from '../api';
import { detailsOf } from '../fields';
import { useLanguage, useTexts } from '../texts';
import { Cover } from './Cover';
import { showValue } from './Fields';

interface StageProps {
  // The one that is open, with the one before it and the one after it where they are there.
  slides: Item[];
  current: Item;
  // Another one is more than half in sight.
  onNear: (item: Item) => void;
  // Another one stands still in the middle.
  onTurn: (item: Item) => void;
}

const stillFor = 90;

// The covers beside each other, to sweep through. The browser does the moving itself, so it follows the finger.
export function Stage({ slides, current, onNear, onTurn }: StageProps) {
  const t = useTexts();
  const strip = useRef<HTMLDivElement>(null);
  const still = useRef<ReturnType<typeof setTimeout>>(undefined);
  const at = slides.indexOf(current);

  // Before anything is drawn. So when the next one becomes the open one, nobody sees that the strip began anew.
  useLayoutEffect(() => {
    if (strip.current !== null) {
      strip.current.scrollLeft = at * strip.current.clientWidth;
    }
  }, [at, current.id]);
  useLayoutEffect(() => () => clearTimeout(still.current), []);

  const follow = () => {
    clearTimeout(still.current);
    if (strip.current === null) {
      return;
    }

    const place = strip.current.scrollLeft / strip.current.clientWidth;
    const near = slides[Math.round(place)];
    if (near === undefined) {
      return;
    }

    onNear(near);
    still.current = setTimeout(() => {
      if (near.id !== current.id && Math.abs(place - Math.round(place)) < 0.02) {
        onTurn(near);
      }
    }, stillFor);
  };
  return (
    <div className="stage strip" ref={strip} onScroll={follow} role="group" aria-label={t.covers} tabIndex={0}>
      {slides.map((item) => (
        <div key={item.id} className="slide" aria-hidden={item !== current}>
          <Cover picture={item.picture} title={item.title} size="l" alt={item.title} isMoving={item === current} />
          <Label item={item} />
        </div>
      ))}
    </div>
  );
}

// What stands on the card beside a picture in a gallery. Each line may hold several values.
const lines: Record<Kind, string[][]> = {
  game: [['releaseDate'], ['platform', 'region'], ['developer'], ['code']],
  film: [['releaseDate'], ['medium', 'season'], ['director'], ['studio']],
  music: [['releaseDate'], ['artist'], ['medium', 'label'], ['code']],
  book: [['releaseDate'], ['author'], ['binding', 'language'], ['publisher']],
  other: [['releaseDate'], ['brand'], ['code']],
};

// Everything on it stands in the details below as well, so a screen reader gets it once.
function Label({ item }: { item: Item }) {
  const language = useLanguage();
  const textOf = (key: string) => {
    const field = detailsOf(item.kind).find((candidate) => candidate.key === key);
    const value = item.details[key];
    if (field === undefined || value === undefined) {
      return '';
    }

    return key === 'releaseDate' ? String(value).slice(0, 4) : key === 'season' ? `${field.name[language]} ${value}` : showValue(field, value, language);
  };
  return (
    <p className="label" aria-hidden="true">
      {lines[item.kind]
        .map((keys) => keys.map(textOf).filter(Boolean).join(', '))
        .filter(Boolean)
        .map((line) => (
          <span key={line}>{line}</span>
        ))}
    </p>
  );
}
