import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, type Item, type Source } from '../api';
import { useNeighbours } from '../collection/order';
import { showDate } from '../dates';
import { unsaved } from '../editing';
import { copyOf, detailsOf } from '../fields';
import { setMoving } from '../moving';
import { usePaper } from '../paper';
import { Facts } from '../parts/Facts';
import { Head } from '../parts/Head';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Stage } from '../parts/Stage';
import { turnTo, wantsCalm } from '../router';
import { useIsWide } from '../screen';
import { useItem, useStore } from '../store/store';
import { useLanguage, useTexts } from '../texts';

// Everything about one copy, to read. Changing it has a screen of its own.
export function ItemScreen({ id }: { id: string }) {
  const item = useItem(id);
  return item === undefined ? <ItemGone /> : <ItemPage item={item} />;
}

export function ItemGone() {
  const t = useTexts();
  const isLoaded = useStore((state) => state.isLoaded);
  return isLoaded ? (
    <div className="empty">
      <p>{t.itemGone}</p>
      <Link to="/" className="main">
        {t.collection}
      </Link>
    </div>
  ) : null;
}

function ItemPage({ item }: { item: Item }) {
  const t = useTexts();
  const { before, after } = useNeighbours(item.id);
  const [near, setNear] = useState({ of: item.id, id: item.id });
  const page = useRef<HTMLElement>(null);
  const isWide = useIsWide();

  // While someone sweeps, the colour and the words follow the cover that is most in sight.
  const slides = [before, item, after].filter((one) => one !== undefined);
  const shown = (near.of === item.id && slides.find(({ id }) => id === near.id)) || item;
  usePaper(shown.picture?.color);

  const sweep = (step: number) => {
    const strip = page.current?.querySelector('.strip');
    strip?.scrollBy({ left: step * strip.clientWidth, behavior: wantsCalm() ? 'instant' : 'smooth' });
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        sweep(event.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <article className="thing" ref={page}>
      <Head above="/" name={t.collection} title={isWide ? shown.title : undefined}>
        <EditLink item={shown} className="tool">
          <Icon name="pencil" />
          {t.edit}
        </EditLink>
      </Head>
      <Stage
        slides={slides}
        current={item}
        onNear={({ id }) => setNear((previous) => (previous.of === item.id && previous.id === id ? previous : { of: item.id, id }))}
        onTurn={({ id }) => {
          setMoving(id);
          turnTo(`/items/${id}`);
        }}
      />
      <About key={shown.id} item={shown} hasTitle={!isWide}>
        {after && shown === item && (
          <Link
            to={`/items/${after.id}`}
            className="panel next"
            onLeave={() => {
              window.scrollTo({ top: 0 });
              sweep(1);
              return false;
            }}
          >
            <span>
              {t.next}
              <strong>{after.title}</strong>
            </span>
            <Icon name="next" />
          </Link>
        )}
      </About>
    </article>
  );
}

function EditLink({ item, className, children }: { item: Item; className?: string; children: ReactNode }) {
  return (
    <Link to={`/items/${item.id}/edit`} className={className} onLeave={() => void unsaved.delete(item.id)}>
      {children}
    </Link>
  );
}

function About({ item, hasTitle, children }: { item: Item; hasTitle: boolean; children: ReactNode }) {
  const t = useTexts();
  const language = useLanguage();
  const others = useStore((state) => state.items);
  const copies = item.barcode === null ? [] : others.filter((other) => other.barcode === item.barcode && other.id !== item.id);
  return (
    <div className="about">
      {hasTitle && <h1>{item.title}</h1>}
      <section className="panel">
        <h2>{t.myCopy}</h2>
        {Object.keys(item.copy).length > 0 ? (
          <Facts fields={copyOf(item.kind)} values={item.copy} />
        ) : (
          <p className="quiet-text">
            {t.nothingAboutCopy} <EditLink item={item}>{t.fillInCopy}</EditLink>
          </p>
        )}
      </section>
      <section className="panel">
        <h2>{t.details}</h2>
        <Facts fields={detailsOf(item.kind)} values={item.details} barcode={item.barcode} />
      </section>
      {copies.length > 0 && (
        <section className="panel">
          <h2>{t.otherCopies}</h2>
          <ul className="links">
            {copies.map((copy) => (
              <li key={copy.id}>
                <Link to={`/items/${copy.id}`} onLeave={() => setMoving(copy.id)}>
                  {[copy.copy.location, showDate(copy.addedAt.slice(0, 10), language)].filter(Boolean).join(', ')}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Sources id={item.id} />
      {children}
      <p className="quiet-text">{t.addedOn(showDate(item.addedAt.slice(0, 10), language))}</p>
    </div>
  );
}

function Sources({ id }: { id: string }) {
  const [sources, setSources] = useState<Source[]>([]);
  useEffect(() => {
    let isCurrent = true;
    api.sources(id).then(
      (loaded) => isCurrent && setSources(loaded),
      // Nice to know, and not worth a message when there is no connection.
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, [id]);
  return <SourceList sources={sources} />;
}

export function SourceList({ sources }: { sources: Source[] }) {
  const t = useTexts();
  return sources.length === 0 ? null : (
    <details className="panel sources">
      <summary>
        {t.foundOn} {t.pages(sources.length)}
        <Icon name="down" isSmall />
      </summary>
      <ul className="links">
        {sources.map(({ url, title }) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noreferrer">
              {title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
