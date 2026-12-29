import { memo, startTransition, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Item, Kind } from '../api';
import { browse, optionsOf, prepareSearch, sortItems, type Filters, type Sort } from '../collection/browse';
import { copyOf, detailsOf, kindOf, kinds, summaryOfItem, type Language } from '../fields';
import { setMoving, useIsMoving } from '../moving';
import { Cover } from '../parts/Cover';
import { showValue } from '../parts/Fields';
import { anyFrame, frameOf } from '../parts/fit';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Sheet } from '../parts/Sheet';
import { prefer, usePreferences } from '../preferences';
import { useStore } from '../store/store';
import { useLanguage, useTexts } from '../texts';

const sorts: Sort[] = ['added', 'title', 'released', 'rating'];

// It stays in place behind every other screen, so it is drawn again only when something in it changes.
export const CollectionScreen = memo(function CollectionScreen() {
  const t = useTexts();
  const language = useLanguage();
  const { view, sort } = usePreferences();
  const items = useStore((state) => state.items);
  const isLoaded = useStore((state) => state.isLoaded);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Kind | null>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [isFiltering, setIsFiltering] = useState(false);

  // The box follows every letter; the shelf follows as soon as it can.
  const question = useDeferredValue(useMemo(() => ({ query, kind, filters }), [query, kind, filters]));
  const sorted = useMemo(() => sortItems(items, sort, language), [items, sort, language]);
  const found = useMemo(() => browse(sorted, question), [sorted, question]);
  const activeFilters = Object.values(filters).flat().length;
  const present = useMemo(() => new Set(items.map((item) => item.kind)), [items]);
  const [onlyKind = null] = present.size === 1 ? present : [kind];
  useEffect(() => prepareSearch(items), [items]);

  const choose = (next: Kind | null) => {
    setKind(next);
    setFilters({});
    window.scrollTo({ top: 0 });
  };

  if (isLoaded && items.length === 0) {
    return <EmptyCollection />;
  }

  return (
    <div className="collection">
      <header className="screen-top">
        <h1>{t.collection}</h1>
        <Link to="/settings" className="round only-phone" aria-label={t.settings}>
          <Icon name="settings" />
        </Link>
      </header>
      <div className="tools">
        <div className="search">
          <Icon name="search" />
          <input type="search" value={query} placeholder={t.search(items.length)} aria-label={t.search(items.length)} autoComplete="off" enterKeyHint="search" onChange={(event) => setQuery(event.target.value)} />
          {query !== '' && (
            <button type="button" className="round" aria-label={t.clearSearch} onClick={() => setQuery('')}>
              <Icon name="close" />
            </button>
          )}
        </div>
        <KindChips items={items} kind={kind} onChoose={choose} language={language} />
      </div>
      <div className="arrange">
        <label className="sort">
          <span className="visually-hidden">{t.sortBy}</span>
          <select value={sort} onChange={(event) => prefer({ sort: event.target.value as Sort })}>
            {sorts.map((name) => (
              <option key={name} value={name}>
                {t.sorts[name]}
              </option>
            ))}
          </select>
          <Icon name="down" />
        </label>
        <span className="found">{found.length < items.length ? t.count(found.length) : ''}</span>
        <button type="button" className="round" aria-label={t.filter} aria-pressed={activeFilters > 0} onClick={() => setIsFiltering(true)}>
          <Icon name="filter" />
          {activeFilters > 0 && <span className="badge">{activeFilters}</span>}
        </button>
        <button type="button" className="round" aria-label={view === 'shelf' ? t.asList : t.asCovers} onClick={() => prefer({ view: view === 'shelf' ? 'list' : 'shelf' })}>
          <Icon name={view === 'shelf' ? 'list' : 'covers'} />
        </button>
      </div>
      {found.length === 0 && isLoaded ? <p className="nothing">{t.nothingMatches}</p> : <Copies items={found} view={view} frame={view === 'shelf' ? frameOf(onlyKind) : anyFrame} />}
      {isFiltering && (
        <FilterSheet items={kind === null ? items : items.filter((item) => item.kind === kind)} kind={kind} filters={filters} count={found.length} onChange={setFilters} onClose={() => setIsFiltering(false)} />
      )}
    </div>
  );
});

function EmptyCollection() {
  const t = useTexts();
  return (
    <div className="empty">
      <span className="empty-shelf" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <h1>{t.emptyTitle}</h1>
      <p>{t.emptyText}</p>
      <Link to="/scan" className="button primary">
        <Icon name="scan" />
        {t.emptyAction}
      </Link>
    </div>
  );
}

function KindChips({ items, kind, onChoose, language }: { items: readonly Item[]; kind: Kind | null; onChoose: (kind: Kind | null) => void; language: Language }) {
  const t = useTexts();
  const counts = useMemo(() => new Map(kinds.map(({ key }) => [key, items.filter((item) => item.kind === key).length])), [items]);
  const present = kinds.filter(({ key }) => (counts.get(key) ?? 0) > 0);
  return present.length < 2 ? null : (
    <div className="chips scrolling" role="group" aria-label={t.kind}>
      <button type="button" className="chip" aria-pressed={kind === null} onClick={() => onChoose(null)}>
        {t.all}
      </button>
      {present.map(({ key }) => (
        <button key={key} type="button" className="chip" aria-pressed={kind === key} onClick={() => onChoose(kind === key ? null : key)}>
          {kindOf(key).plural[language]} <small>{counts.get(key)}</small>
        </button>
      ))}
    </div>
  );
}

const drawnFirst = 30;
const drawnMore = 45;

// A long shelf is drawn piece by piece, always a few screens ahead of whoever scrolls.
function Copies({ items, view, frame }: { items: Item[]; view: 'shelf' | 'list'; frame: number }) {
  const t = useTexts();
  const language = useLanguage();
  const [drawn, setDrawn] = useState({ items, count: drawnFirst });
  const count = drawn.items === items ? drawn.count : drawnFirst;
  const end = useRef<HTMLDivElement>(null);
  const hasMore = count < items.length;
  useEffect(() => {
    if (!hasMore || end.current === null) {
      return undefined;
    }

    // As a transition, so that drawing more never holds up the scrolling itself.
    const drawMore = () => startTransition(() => setDrawn({ items, count: count + drawnMore }));
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && drawMore(), { rootMargin: '1600px' });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [hasMore, items, count]);

  const season = detailsOf('film').find(({ key }) => key === 'season')?.name[language] ?? '';
  return (
    <>
      <ul className={view} aria-label={t.collection}>
        {items.slice(0, count).map((item) => (
          <Copy key={item.id} item={item} summary={summaryOfItem(item, season)} frame={frame} />
        ))}
      </ul>
      <div ref={end} />
    </>
  );
}

const Copy = memo(function Copy({ item, summary, frame }: { item: Item; summary: string; frame: number }) {
  const isMoving = useIsMoving(item.id);
  return (
    <li>
      <Link to={`/items/${item.id}`} className="copy" onLeave={() => setMoving(item.id)}>
        <Cover picture={item.picture} kind={item.kind} title={item.title} size="s" frame={frame} isMoving={isMoving} />
        <span className="caption">
          <strong>{item.title}</strong>
          <small>{summary}</small>
        </span>
      </Link>
    </li>
  );
});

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
        {groups.map(({ field, options }) => (
          <FilterGroup key={field.key} name={field.name[language]}>
            {options.map(({ value, count: number }) => (
              <button key={value} type="button" className="chip" aria-pressed={(filters[field.key] ?? []).includes(value)} onClick={() => toggle(field.key, value)}>
                {showValue(field, value, language)} <small>{number}</small>
              </button>
            ))}
          </FilterGroup>
        ))}
      </div>
      <footer className="sheet-actions">
        <button type="button" onClick={() => onChange({})}>
          {t.clearFilters}
        </button>
        <button type="button" className="primary" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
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
      <div className="chips" role="group" aria-label={name}>
        {isOpen ? children : children.slice(0, shownOptions)}
        {children.length > shownOptions && !isOpen && (
          <button type="button" className="chip more" onClick={() => setIsOpen(true)}>
            {t.more}
          </button>
        )}
      </div>
    </section>
  );
}
