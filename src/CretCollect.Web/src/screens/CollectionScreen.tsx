import { memo, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { Item, Kind } from '../api';
import { browse, isDescending, optionsOf, prepareSearch, sortItems, type Filters, type Sort } from '../collection/browse';
import { ChooseBar } from '../collection/ChooseBar';
import { beginChoosing } from '../collection/chosen';
import { readColumn } from '../collection/columns';
import { Covers } from '../collection/Covers';
import { setOrder } from '../collection/order';
import { Table } from '../collection/Table';
import { copyOf, detailsOf, kindOf, kinds, type Field, type Language } from '../fields';
import { Count } from '../parts/Count';
import { showValue } from '../parts/Fields';
import { frameOf } from '../parts/fit';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Pick } from '../parts/Pick';
import { Sheet } from '../parts/Sheet';
import { prefer, usePreferences } from '../preferences';
import { choosing, rearrange, useIsAt } from '../router';
import { useIsWide } from '../screen';
import { groupsOf, type ShelfOrder } from '../shelf/arrange';
import { formatOf } from '../shelf/boxes';
import { Shelf } from '../shelf/Shelf';
import { useStore } from '../store/store';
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
  const { view: preferred, sort: preferredSort, isReversed, shelfOrder, density } = usePreferences();
  const view = views.find((name) => name === preferred) ?? 'covers';
  const items = useStore((state) => state.items);
  const isLoaded = useStore((state) => state.isLoaded);
  const isChoosing = useIsAt(choosing);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Kind | null>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [isFiltering, setIsFiltering] = useState(false);
  const counted = useMemo(() => kinds.map(({ key }) => ({ key, isThere: items.some((item) => item.kind === key) })).filter(({ isThere }) => isThere), [items]);
  const kind = counted.length === 1 ? (counted[0]?.key ?? null) : counted.some(({ key }) => key === chosen) ? chosen : null;

  // Only by what is known of something.
  const possible = useMemo(() => sorts.filter((name) => name === 'title' || items.some((item) => readColumn(item, name).length > 0)), [items]);
  const sort = possible.includes(preferredSort) || isColumnOnly(preferredSort) ? preferredSort : 'added';

  // The box follows every letter; the wall follows as soon as it can.
  const asked = useDeferredValue(query);
  const sorted = useMemo(() => sortItems(items, sort, language, isReversed, ranksOf(sort)), [items, sort, language, isReversed]);
  const matching = useMemo(() => browse(sorted, { query: asked, kind: null, filters: {} }), [sorted, asked]);
  const found = useMemo(() => browse(matching, { query: '', kind, filters }), [matching, kind, filters]);
  const groups = useMemo(() => (view === 'spines' ? groupsOf(found, shelfOrder, language, (item) => placeOf(item, language)) : null), [view, found, shelfOrder, language]);
  const active = Object.values(filters).flat().length;
  const columns = (useIsWide() ? columnsWhenWide : columnsOnPhone)[density] ?? 3;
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
  const words = (
    <Words
      options={[
        ...(counted.length > 1 ? [{ value: null, name: t.all, count: matching.length }] : []),
        ...counted.map(({ key }) => ({ value: key, name: kindOf(key).plural[language], count: matching.filter((item) => item.kind === key).length })),
      ]}
      value={kind}
      onChoose={choose}
    />
  );
  const nameOf = (name: Sort) => nameOfColumn(name, kind, t.columns, language);

  // Choosing the same once more turns it around.
  const sortBy = (next: Sort) => rearrange(() => prefer({ sort: next, isReversed: next === sort && !isReversed }));
  return (
    <>
      <header className="top">
        <div className="headline">
          {words}
          <Link to="/settings" className="symbol only-phone" aria-label={t.settings}>
            <Icon name="settings" />
          </Link>
        </div>
        <Tools view={view} count={items.length} query={query} onSearch={setQuery} active={active} onFilter={() => setIsFiltering(true)} />
      </header>
      <div className="arrange">
        {view === 'spines' ? (
          <Pick label={t.sortBy} options={shelfOrders.map((value) => ({ value, name: value === 'format' ? nameOf('format') : t.shelfOrders[value] }))} value={shelfOrder} onChange={(next) => rearrange(() => prefer({ shelfOrder: next }))} />
        ) : (
          <Pick label={t.sortBy} options={[...new Set([...possible, sort])].map((value) => ({ value, name: t.sorts[value as keyof typeof t.sorts] ?? nameOf(value) }))} value={sort} onChange={sortBy}>
            <Icon name={isDescending(sort, isReversed) ? 'descending' : 'ascending'} />
          </Pick>
        )}
        {!isChoosing && (
          <button type="button" onClick={() => beginChoosing()}>
            {t.choose}
          </button>
        )}
        {view === 'covers' && (
          <button type="button" onClick={() => rearrange(() => prefer({ density: (density + 1) % columnsOnPhone.length }))}>
            {t.beside(columns)}
          </button>
        )}
      </div>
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
      {isFiltering && <FilterSheet items={kind === null ? matching : matching.filter((item) => item.kind === kind)} kind={kind} filters={filters} count={found.length} onChange={setFilters} onClose={() => setIsFiltering(false)} />}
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
  const [only] = options;
  if (options.length === 1 && only !== undefined) {
    return (
      <h1 className="words">
        <span>
          {only.name}
          <Count value={only.count} />
        </span>
      </h1>
    );
  }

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
}

function Tools({ view, count, query, onSearch, active, onFilter }: ToolsProps) {
  const t = useTexts();
  const isWide = useIsWide();
  const [isSearching, setIsSearching] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const search = (
    <div className="search">
      <input ref={box} type="search" value={query} placeholder={t.search(count)} aria-label={t.search(count)} autoComplete="off" enterKeyHint="search" onChange={(event) => onSearch(event.target.value)} />
      {(!isWide || query !== '') && (
        <button
          type="button"
          className="symbol"
          aria-label={t.clearSearch}
          onClick={() => {
            onSearch('');
            setIsSearching(false);
          }}
        >
          <Icon name="close" />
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
      <div className="views" role="group" aria-label={t.showAs}>
        {views.map((name) => (
          <button key={name} type="button" aria-pressed={view === name} onClick={() => rearrange(() => prefer({ view: name }))}>
            {t.views[name]}
          </button>
        ))}
      </div>
      {isWide ? (
        search
      ) : (
        <button type="button" onClick={openSearch}>
          {t.find}
        </button>
      )}
      <button type="button" onClick={onFilter}>
        {t.filter}
        {active > 0 && <Count value={active} />}
      </button>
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
      <Link to="/scan" className="main">
        {t.emptyAction}
      </Link>
    </div>
  );
}

interface FilterSheetProps {
  items: readonly Item[];
  kind: Kind | null;
  filters: Filters;
  count: number;
  onChange: (filters: Filters) => void;
  onClose: () => void;
}

// Without a kind only what every kind has, because the others mean something different in each.
const sharedFilters = new Set(['location', 'condition', 'tags']);

function FilterSheet({ items, kind, filters, count, onChange, onClose }: FilterSheetProps) {
  const t = useTexts();
  const language = useLanguage();
  const fields = kind === null ? copyOf('other').filter(({ key }) => sharedFilters.has(key)) : [...detailsOf(kind), ...copyOf(kind)].filter(({ filter }) => filter);
  const toggle = (key: string, value: string) => {
    const chosen = filters[key] ?? [];
    onChange({ ...filters, [key]: chosen.includes(value) ? chosen.filter((other) => other !== value) : [...chosen, value] });
  };
  const groups = fields.map((field) => ({ field, options: optionsOf(items, field.key) })).filter(({ options }) => options.length > 0);
  return (
    <Sheet title={t.filter} onClose={onClose}>
      <div className="filters">
        {groups.length === 0 && <p className="quiet-text">{t.nothingToFilter}</p>}
        {groups.map(({ field, options }) => (
          <FilterGroup key={field.key} name={field.name[language]}>
            {options.map(({ value, count: number }) => (
              <button key={value} type="button" className="choice" aria-pressed={(filters[field.key] ?? []).includes(value)} onClick={() => toggle(field.key, value)}>
                {showValue(field, value, language)}
                <Count value={number} />
              </button>
            ))}
          </FilterGroup>
        ))}
      </div>
      <footer className="actions">
        <button type="button" onClick={() => onChange({})}>
          {t.clearFilters}
        </button>
        <button type="button" className="main" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
          {t.showResults(count)}
        </button>
      </footer>
    </Sheet>
  );
}

const shownOptions = 10;

function FilterGroup({ name, children }: { name: string; children: ReactNode[] }) {
  const t = useTexts();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <section>
      <h3>{name}</h3>
      <div className="choices" role="group" aria-label={name}>
        {isOpen ? children : children.slice(0, shownOptions)}
        {children.length > shownOptions && !isOpen && (
          <button type="button" className="choice" onClick={() => setIsOpen(true)}>
            {t.more}
          </button>
        )}
      </div>
    </section>
  );
}
