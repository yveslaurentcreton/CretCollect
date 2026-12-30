import { memo, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { Item, Kind } from '../api';
import { browse, isDescending, prepareSearch, sortItems, type Filters, type Sort } from '../collection/browse';
import { ChooseBar } from '../collection/ChooseBar';
import { beginChoosing } from '../collection/chosen';
import { readColumn } from '../collection/columns';
import { Covers } from '../collection/Covers';
import { FilterSheet } from '../collection/FilterSheet';
import { setOrder } from '../collection/order';
import { Table } from '../collection/Table';
import { copyOf, detailsOf, kindOf, kinds, type Field, type Language } from '../fields';
import { Badge } from '../parts/Badge';
import { Choices } from '../parts/Choices';
import { Count } from '../parts/Count';
import { frameOf } from '../parts/fit';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Pick } from '../parts/Pick';
import { prefer, usePreferences } from '../preferences';
import { choosing, rearrange, useIsAt } from '../router';
import { useIsWide } from '../screen';
import { groupsOf, type ShelfOrder } from '../shelf/arrange';
import { formatOf } from '../shelf/boxes';
import { Shelf } from '../shelf/Shelf';
import { useStore } from '../store/store';
import { useVisible } from '../store/useVisible';
import { useLanguage, useTexts } from '../texts';

const views = ['covers', 'list', 'spines'] as const;
const sorts: Sort[] = ['added', 'title', 'releaseDate', 'rating', 'format', 'maker', 'location', 'condition', 'price'];
const shelfOrders: ShelfOrder[] = ['format', 'title', 'color'];

// How many covers stand beside each other, from few to many.
const columnsOnPhone = [2, 3, 4, 6];
const columnsWhenWide = [5, 8, 11, 15];

// It stays in place behind every other screen, so it is drawn again only when something in it changes.
export const CollectionScreen = memo(function CollectionScreen() {
  const t = useTexts();
  const language = useLanguage();
  const isWide = useIsWide();
  const { view: preferred, sort: preferredSort, isReversed, shelfOrder, density, hasKinds } = usePreferences();
  const view = views.find((name) => name === preferred) ?? 'covers';
  const items = useVisible();
  const isLoaded = useStore((state) => state.isLoaded);
  const isChoosing = useIsAt(choosing);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Kind | null>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [isFiltering, setIsFiltering] = useState(false);

  // Of one kind there is nothing to choose, so nothing about it takes room.
  const known = useMemo(() => kinds.map(({ key }) => key).filter((key) => items.some((item) => item.kind === key)), [items]);
  const hasSeveral = known.length > 1;
  const hasWords = hasSeveral && hasKinds;
  const kind = hasSeveral ? (known.find((key) => key === chosen) ?? null) : (known[0] ?? null);

  // Only by what is known of something.
  const possible = useMemo(() => sorts.filter((name) => name === 'title' || items.some((item) => readColumn(item, name).length > 0)), [items]);
  const sort = possible.includes(preferredSort) || isColumnOnly(preferredSort) ? preferredSort : 'added';

  // The box follows every letter; the wall follows as soon as it can.
  const asked = useDeferredValue(query);
  const sorted = useMemo(() => sortItems(items, sort, language, isReversed, ranksOf(sort)), [items, sort, language, isReversed]);
  const matching = useMemo(() => browse(sorted, { query: asked, kind: null, filters: {} }), [sorted, asked]);
  const found = useMemo(() => browse(matching, { query: '', kind, filters }), [matching, kind, filters]);
  const groups = useMemo(() => (view === 'spines' ? groupsOf(found, shelfOrder, language, (item) => placeOf(item, language)) : null), [view, found, shelfOrder, language]);
  const active = Object.values(filters).flat().length + (hasSeveral && !hasWords && kind !== null ? 1 : 0);
  const columns = (isWide ? columnsWhenWide : columnsOnPhone)[density] ?? 3;
  useEffect(() => prepareSearch(items), [items]);
  useEffect(() => setOrder(groups?.flatMap((group) => group.items) ?? found), [groups, found]);

  if (isLoaded && items.length === 0) {
    return <EmptyCollection />;
  }

  const choose = (next: Kind | null) =>
    rearrange(() => {
      setChosen(next);
      setFilters({});
      window.scrollTo({ top: 0 });
    });
  const countOf = (key: Kind) => matching.filter((item) => item.kind === key).length;
  const nameOf = (name: Sort) => nameOfColumn(name, kind, t.columns, language);

  // Choosing the same once more turns it around.
  const sortBy = (next: Sort) => rearrange(() => prefer({ sort: next, isReversed: next === sort && !isReversed }));
  const arrange = (
    <>
      {view === 'spines' ? (
        <Pick label={t.sortBy} options={shelfOrders.map((value) => ({ value, name: value === 'format' ? nameOf('format') : t.shelfOrders[value] }))} value={shelfOrder} onChange={(next) => rearrange(() => prefer({ shelfOrder: next }))} />
      ) : (
        <Pick
          label={t.sortBy}
          options={[...new Set([...possible, sort])].map((value) => ({ value, name: t.sorts[value as keyof typeof t.sorts] ?? nameOf(value) }))}
          value={sort}
          onChange={sortBy}
          mark={<Icon name={isDescending(sort, isReversed) ? 'descending' : 'ascending'} isSmall />}
        />
      )}
      {!isChoosing && (
        <button type="button" className="plain" onClick={() => beginChoosing()}>
          {t.choose}
        </button>
      )}
      {view === 'covers' && (
        <button type="button" className="plain" onClick={() => rearrange(() => prefer({ density: (density + 1) % columnsOnPhone.length }))}>
          {t.beside(columns)}
        </button>
      )}
    </>
  );
  return (
    <>
      <header className={hasWords ? 'top' : 'top bare'}>
        {hasWords ? <Words options={[{ value: null, name: t.all, count: matching.length }, ...known.map((key) => ({ value: key, name: kindOf(key).plural[language], count: countOf(key) }))]} value={kind} onChoose={choose} /> : <h1 className="visually-hidden">{t.collection}</h1>}
        <Tools view={view} count={items.length} query={query} onSearch={setQuery} active={active} onFilter={() => setIsFiltering(true)}>
          {isWide && <div className="arrange">{arrange}</div>}
        </Tools>
      </header>
      {!isWide && <div className="arrange">{arrange}</div>}
      {found.length === 0 && isLoaded ? (
        <p className="nothing">{t.nothingMatches}</p>
      ) : groups !== null ? (
        <Shelf groups={groups} isByTitle={shelfOrder === 'title'} />
      ) : view === 'list' ? (
        <Table items={found} kind={kind} sort={sort} isReversed={isReversed} onSort={sortBy} nameOf={nameOf} />
      ) : (
        <Covers items={found} columns={columns} frame={frameOf(kind)} />
      )}
      {isChoosing && <ChooseBar found={found} />}
      {isFiltering && (
        <FilterSheet
          items={kind === null ? matching : matching.filter((item) => item.kind === kind)}
          kind={kind}
          filters={filters}
          count={found.length}
          onChange={setFilters}
          kinds={hasSeveral && !hasWords ? known.map((key) => ({ key, count: countOf(key) })) : []}
          onKind={choose}
          onClose={() => setIsFiltering(false)}
        />
      )}
    </>
  );
});

// A platform or a format, in the order in which fields.json proposes them. Books and the rest stand by their kind.
const formatFieldOf = (kind: Kind): Field | undefined => (kind === 'game' || kind === 'film' || kind === 'music' ? detailsOf(kind).find(({ key }) => key === 'platform' || key === 'medium') : undefined);

function placeOf(item: Item, language: Language): { name: string; place: number } {
  const format = formatFieldOf(item.kind) === undefined ? '' : formatOf(item);
  const known = formatFieldOf(item.kind)?.suggestions?.indexOf(format) ?? -1;
  return { name: format || kindOf(item.kind).plural[language], place: kinds.findIndex(({ key }) => key === item.kind) * 1_000 + (known === -1 ? 999 : known) };
}

// What the table can sort by and the list of choices does not offer.
const isColumnOnly = (sort: Sort): boolean => sort === 'edition' || sort === 'genre' || sort === 'completeness';

// From as new to poor, and from loose to sealed.
const ranksOf = (sort: Sort): string[] => copyOf('game').find(({ key }) => key === sort)?.choices?.map(({ key }) => key) ?? [];

// Of one kind the format and the maker have a name of their own, such as platform and artist.
const makerFields: Record<Kind, string> = { game: 'developer', film: 'director', music: 'artist', book: 'author', other: 'brand' };

function nameOfColumn(column: Sort, kind: Kind | null, names: Record<Sort, string>, language: Language): string {
  const fieldOf = (key: string) => (kind === null ? undefined : detailsOf(kind).find((field) => field.key === key));
  const field = kind === null ? undefined : column === 'format' ? (formatFieldOf(kind) ?? fieldOf('binding')) : column === 'maker' ? fieldOf(makerFields[kind]) : undefined;
  return field?.name[language] ?? names[column];
}

interface WordsProps {
  options: { value: Kind | null; name: string; count: number }[];
  value: Kind | null;
  onChoose: (value: Kind | null) => void;
}

// The kinds in large words, which are the title of the screen as well.
function Words({ options, value, onChoose }: WordsProps) {
  const t = useTexts();
  return (
    <>
      <h1 className="visually-hidden">{t.collection}</h1>
      <div className="words" role="group" aria-label={t.kind}>
        {options.map(({ value: kind, name, count }) => (
          <button
            key={kind}
            type="button"
            aria-pressed={value === kind}
            onClick={(event) => {
              event.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
              onChoose(kind);
            }}
          >
            {name}
            <Count value={count} />
          </button>
        ))}
      </div>
    </>
  );
}

interface ToolsProps {
  view: (typeof views)[number];
  count: number;
  query: string;
  onSearch: (query: string) => void;
  active: number;
  onFilter: () => void;
  children: ReactNode;
}

function Tools({ view, count, query, onSearch, active, onFilter, children }: ToolsProps) {
  const t = useTexts();
  const isWide = useIsWide();
  const [isSearching, setIsSearching] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const search = (
    <div className="box search">
      <Icon name="search" />
      <input ref={box} type="search" value={query} placeholder={t.search(count)} aria-label={t.search(count)} autoComplete="off" enterKeyHint="search" onChange={(event) => onSearch(event.target.value)} />
      {(!isWide || query !== '') && (
        <button
          type="button"
          aria-label={t.clearSearch}
          onClick={() => {
            onSearch('');
            setIsSearching(false);
          }}
        >
          <Icon name="close" isSmall />
        </button>
      )}
    </div>
  );

  // A phone opens its keyboard only for a box that is there within the press itself.
  const openSearch = () => {
    flushSync(() => setIsSearching(true));
    box.current?.focus();
  };
  if (!isWide && (isSearching || query !== '')) {
    return <div className="tools">{search}</div>;
  }

  return (
    <div className="tools">
      <Choices label={t.showAs} options={views.map((name) => ({ value: name, name: t.views[name] }))} value={view} onChange={(name) => name && rearrange(() => prefer({ view: name }))} />
      {isWide ? (
        search
      ) : (
        <button type="button" className="tool square" aria-label={t.find} onClick={openSearch}>
          <Icon name="search" />
        </button>
      )}
      <button type="button" className={isWide ? 'tool' : 'tool square'} aria-label={isWide ? undefined : [t.filter, active || ''].join(' ').trim()} onClick={onFilter}>
        <Icon name="filter" />
        {isWide && t.filter}
        <Badge value={active} />
      </button>
      {children}
    </div>
  );
}

function EmptyCollection() {
  const t = useTexts();
  return (
    <div className="empty">
      <span className="empty-wall" aria-hidden="true">
        {Array.from({ length: 9 }, (_, index) => (
          <i key={index} />
        ))}
      </span>
      <h1>{t.emptyTitle}</h1>
      <p>{t.emptyText}</p>
      <Link to="/add" className="main">
        <Icon name="plus" />
        {t.emptyAction}
      </Link>
    </div>
  );
}
