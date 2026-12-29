import { memo, type CSSProperties } from 'react';
import type { Item } from '../api';
import { setMoving, useIsMoving } from '../moving';
import { Cover } from '../parts/Cover';
import { anyFrame } from '../parts/fit';
import { Link } from '../parts/Link';
import { useSummaryOf, useTexts } from '../texts';
import { useDrawn } from './useDrawn';

interface CoversProps {
  items: Item[];
  columns: number;
  // The shape of all of them, as width by height.
  frame: number;
}

// From edge to edge, all of one size. The titles stand on the covers already.
export function Covers({ items, columns, frame }: CoversProps) {
  const t = useTexts();
  const summaryOf = useSummaryOf();
  const [count, end] = useDrawn(items, 36, 48);
  return (
    <>
      <ul className="covers" aria-label={t.collection} style={{ '--columns': columns, '--frame': frame } as CSSProperties}>
        {items.slice(0, count).map((item) => (
          <Tile key={item.id} item={item} summary={summaryOf(item)} frame={frame} />
        ))}
      </ul>
      <div ref={end} />
    </>
  );
}

const Tile = memo(function Tile({ item, summary, frame }: { item: Item; summary: string; frame: number }) {
  const isMoving = useIsMoving(item.id);
  return (
    <li>
      <Link to={`/items/${item.id}`} className="copy" data-moves={item.id} onLeave={() => setMoving(item.id)}>
        <Cover picture={item.picture} title={item.title} size="s" frame={frame} isMoving={isMoving} />
        <span className="name">
          <strong>{item.title}</strong> <small>{summary}</small>
        </span>
      </Link>
    </li>
  );
});

export function List({ items }: { items: Item[] }) {
  const t = useTexts();
  const summaryOf = useSummaryOf();
  const [count, end] = useDrawn(items, 30, 45);
  return (
    <>
      <ul className="list" aria-label={t.collection}>
        {items.slice(0, count).map((item) => (
          <Line key={item.id} item={item} summary={summaryOf(item)} />
        ))}
      </ul>
      <div ref={end} />
    </>
  );
}

const Line = memo(function Line({ item, summary }: { item: Item; summary: string }) {
  const isMoving = useIsMoving(item.id);
  return (
    <li>
      <Link to={`/items/${item.id}`} className="copy" onLeave={() => setMoving(item.id)}>
        <span data-moves={item.id}>
          <Cover picture={item.picture} title="" size="s" frame={anyFrame} isMoving={isMoving} />
        </span>
        <span className="caption">
          <strong>{item.title}</strong>
          <small>{summary}</small>
        </span>
        <span className="year">{String(item.details.releaseDate ?? '').slice(0, 4)}</span>
      </Link>
    </li>
  );
});
