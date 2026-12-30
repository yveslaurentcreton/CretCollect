import { memo, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Item } from '../api';
import { ItemLink } from '../collection/ItemLink';
import { useDrawn } from '../collection/useDrawn';
import { inkOn } from '../colors';
import { setMoving, useMoving } from '../moving';
import { Count } from '../parts/Count';
import { Cover } from '../parts/Cover';
import { blankRatio } from '../parts/fit';
import { useIsWide, useWidth } from '../screen';
import { useTexts } from '../texts';
import { fillBoards, lettersOf, type Board, type Group, type Part } from './arrange';
import { boxOf } from './boxes';

// The collection as it stands at home: spine beside spine, in the proportions of the real boxes.

// Points of the screen for a millimetre. A spine is wider than it really is, or nobody could read it or press it: with the
// room between two of them, each has at least 24 points.
const high = 0.86;
const wideScale = 1.14;
const between = 2;
const widthOfDepth = (depth: number): number => Math.min(46, Math.max(24 - between, 9 + depth * 1.15));

// What the letters of a name take on average, a little wide, so that a name never runs into the next one.
const widthOfName = (name: string): number => (name === '' ? 0 : Math.round(name.length * 6.5 + 14));

const averageLetter = 0.385;
const smallestLetter = 10.5;
const largestLetter = 17;

export function Shelf({ groups, isByTitle }: { groups: Group[]; isByTitle: boolean }) {
  const t = useTexts();
  const frame = useRef<HTMLDivElement>(null);
  const width = useWidth(frame);
  const scale = useIsWide() ? wideScale : 1;
  const boards = useMemo(() => (width === 0 ? [] : fillBoards(groups, width, (item) => Math.round(widthOfDepth(boxOf(item).depth) * scale) + between, widthOfName)), [groups, width, scale]);
  const [count, end] = useDrawn(boards, 5, 10);

  // The box that came forward is the one that moves along when its item opens, and it stays so for whoever comes back.
  const forward = useMoving();
  return (
    <div className="shelf" aria-label={t.collection} role="group">
      <div ref={frame} />
      {boards.slice(0, count).map((board) => (
        <BoardOf key={board[0]?.items[0]?.id} board={board} scale={scale} isByTitle={isByTitle} pulled={board.some(({ items }) => items.some(({ id }) => id === forward)) ? forward : null} />
      ))}
      <div className="empty-boards" ref={end} />
    </div>
  );
}

interface BoardProps {
  board: Board;
  scale: number;
  isByTitle: boolean;
  pulled: string | null;
}

const BoardOf = memo(function BoardOf({ board, scale, isByTitle, pulled }: BoardProps) {
  return (
    <div className="board">
      {board.map((part) => (
        <PartOf key={part.items[0]?.id} part={part} scale={scale} isByTitle={isByTitle} pulled={pulled} />
      ))}
    </div>
  );
});

function PartOf({ part, scale, isByTitle, pulled }: Omit<BoardProps, 'board'> & { part: Part }) {
  const { name, count, items } = part;
  const shown = items.find(({ id }) => id === pulled);
  return (
    <section style={{ '--name': `${widthOfName(name)}px` } as CSSProperties}>
      <ul>
        {items.map((item) => (
          <Spine key={item.id} item={item} scale={scale} isPulled={item.id === pulled} />
        ))}
      </ul>
      <h2>
        {shown ? (
          <strong>{[shown.title, String(shown.details.releaseDate ?? '').slice(0, 4)].filter(Boolean).join(', ')}</strong>
        ) : (
          <>
            {name || (isByTitle && lettersOf(items))}
            {name !== '' && count !== null && <Count value={count} />}
          </>
        )}
      </h2>
    </section>
  );
}

const Spine = memo(function Spine({ item, scale, isPulled }: { item: Item; scale: number; isPulled: boolean }) {
  const [hasFront, setHasFront] = useState(false);
  if (isPulled && !hasFront) {
    setHasFront(true);
  }

  const { picture, title } = item;
  const { height, depth, cap } = boxOf(item);
  const width = widthOfDepth(depth);
  const stands = height * high;
  const room = stands - (cap === null ? 12 : 32);
  const letter = Math.max(smallestLetter, Math.min(largestLetter, width * 0.7, room / (title.length * averageLetter)));
  const style = {
    '--width': `${Math.round(width * scale)}px`,
    '--height': `${Math.round(stands * scale)}px`,
    '--front': `${Math.round(stands * scale * (picture === null ? blankRatio : picture.width / picture.height))}px`,
    '--letter': `${(letter * scale).toFixed(1)}px`,
    ...(picture?.edge && { '--spine': picture.edge, '--spine-ink': inkOn(picture.edge, picture.color) }),
    ...(cap && { '--cap': cap.ground, '--cap-ink': cap.ink }),
  } as CSSProperties;

  // With a finger or a mouse the box first comes forward. From a keyboard or a screen reader the item opens at once.
  const leave = (press: { detail: number }) => {
    setMoving(item.id);
    return isPulled || press.detail === 0;
  };
  return (
    <li className={isPulled ? 'spine pulled' : 'spine'} style={style}>
      <ItemLink item={item} onLeave={leave}>
        <span className="side" data-moves={item.id}>
          {cap && <i>{cap.name}</i>} <span>{title}</span>
        </span>
        {hasFront && (
          <span className="front" aria-hidden="true">
            <Cover picture={picture} title={title} size="s" isMoving={isPulled} />
          </span>
        )}
      </ItemLink>
    </li>
  );
});
