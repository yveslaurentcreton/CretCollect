import { memo, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import type { FieldValue, Item, Kind } from '../api';
import { showDate } from '../dates';
import { copyOf, detailsOf, type Language } from '../fields';
import { setMoving, useIsMoving } from '../moving';
import { Cover } from '../parts/Cover';
import { showValue } from '../parts/Fields';
import { anyFrame } from '../parts/fit';
import { Icon } from '../parts/Icon';
import { useIsWide, useWidth } from '../screen';
import { boxOf, formatOf } from '../shelf/boxes';
import { useLanguage, useTexts } from '../texts';
import { isDescending, type Sort } from './browse';
import { betweenColumns, columnsThatFit, readColumn, widthsOf, type Column } from './columns';
import { ItemLink } from './ItemLink';
import { useDrawn } from './useDrawn';

interface TableProps {
  items: Item[];
  kind: Kind | null;
  sort: Sort;
  isReversed: boolean;
  onSort: (sort: Sort) => void;
  nameOf: (column: Sort) => string;
}

const coverWidth = 36;

// A line for each item, with as many columns as fit. Pressing the name of a column sorts by it, and once more turns it around.
export function Table({ items, kind, sort, isReversed, onSort, nameOf }: TableProps) {
  const t = useTexts();
  const frame = useRef<HTMLDivElement>(null);
  const isWide = useIsWide();
  const width = useWidth(frame) - coverWidth - betweenColumns(isWide);
  const shown = useMemo(() => columnsThatFit(items, kind, sort, width, isWide), [items, kind, sort, width, isWide]);
  const [count, end] = useDrawn(items, 30, 45);
  const cells = [`${coverWidth}px`, 'minmax(0, 1fr)', ...widthsOf(shown, width, isWide).map((one) => `${one}px`)].join(' ');
  return (
    <div className="table" role="table" aria-label={t.collection} style={{ '--cells': cells, '--between': `${betweenColumns(isWide)}px` } as CSSProperties}>
      <div className="measure" ref={frame} />
      <div role="rowgroup" className="table-top">
        <div role="row" className="cells">
          <span role="columnheader">
            <span className="visually-hidden">{t.cover}</span>
          </span>
          {(['title', ...shown] as Sort[]).map((column) => {
            const isSorted = column === sort;
            const direction = isDescending(column, isReversed) ? 'descending' : 'ascending';
            return (
              <span key={column} role="columnheader" aria-sort={isSorted ? direction : 'none'} data-column={column}>
                <button type="button" onClick={() => onSort(column)}>
                  {nameOf(column)}
                  {isSorted && <Icon name={direction} isSmall />}
                </button>
              </span>
            );
          })}
        </div>
      </div>
      <div role="rowgroup">
        {items.slice(0, count).map((item) => (
          <Line key={item.id} item={item} columns={shown} isWide={isWide} />
        ))}
      </div>
      <div ref={end} />
    </div>
  );
}

const Line = memo(function Line({ item, columns, isWide }: { item: Item; columns: Column[]; isWide: boolean }) {
  const isMoving = useIsMoving(item.id);
  const language = useLanguage();
  return (
    <div role="row" className="cells line">
      <span role="cell" data-moves={item.id}>
        <Cover picture={item.picture} title="" size="s" frame={anyFrame} isMoving={isMoving} />
      </span>
      <span role="cell">
        <ItemLink item={item} onLeave={() => setMoving(item.id)}>
          {item.title}
        </ItemLink>
      </span>
      {columns.map((column) => (
        <span key={column} role="cell" data-column={column}>
          {showColumn(item, column, language, isWide)}
        </span>
      ))}
    </div>
  );
});

function showColumn(item: Item, column: Column, language: Language, isWide: boolean): ReactNode {
  const values = readColumn(item, column);
  const [value] = values;
  if (value === undefined) {
    return null;
  }

  switch (column) {
    case 'format':
      return <Format item={item} isWide={isWide} />;
    case 'releaseDate':
      return value.slice(0, 4);
    case 'added':
      return showDate(value.slice(0, 10), language, true);
    case 'rating':
      return (
        <>
          {value}
          <Icon name="star" isSmall />
        </>
      );
    default: {
      const field = [...detailsOf(item.kind), ...copyOf(item.kind)].find(({ key }) => key === column);
      return field === undefined ? values.join(', ') : showValue(field, (item.details[column] ?? item.copy[column]) as FieldValue, language);
    }
  }
}

// As on the spine of the box, and on a larger screen with its whole name.
function Format({ item, isWide }: { item: Item; isWide: boolean }) {
  const { cap } = boxOf(item);
  const name = formatOf(item);
  return (
    <>
      {cap && (
        <i className="cap" style={{ '--cap': cap.ground, '--cap-ink': cap.ink } as CSSProperties} title={name}>
          {cap.name}
        </i>
      )}
      {(isWide || cap === null) && name}
    </>
  );
}
