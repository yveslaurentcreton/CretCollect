import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { api, type Item, type Source } from '../api';
import { showDate } from '../dates';
import { unsaved } from '../editing';
import { copyOf, detailsOf, kindOf, summaryOfItem } from '../fields';
import { setMoving } from '../moving';
import { Cover } from '../parts/Cover';
import { Facts } from '../parts/Facts';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { goBack } from '../router';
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
      <Link to="/" className="button">
        {t.collection}
      </Link>
    </div>
  ) : null;
}

function ItemPage({ item }: { item: Item }) {
  const t = useTexts();
  const language = useLanguage();
  const others = useStore((state) => state.items);
  const copies = item.barcode === null ? [] : others.filter((other) => other.barcode === item.barcode && other.id !== item.id);
  const season = detailsOf('film').find(({ key }) => key === 'season')?.name[language] ?? '';
  const toEdit = (content: ReactNode, className: string) => (
    <Link to={`/items/${item.id}/edit`} className={className} onLeave={() => unsaved.delete(item.id)}>
      {content}
    </Link>
  );
  return (
    <article className="item" style={{ '--glow': item.picture?.color ?? 'transparent' } as CSSProperties}>
      <header className="screen-top over">
        <button type="button" className="round" aria-label={t.back} onClick={() => goBack('/')}>
          <Icon name="back" />
        </button>
        {toEdit(
          <>
            <Icon name="edit" />
            {t.edit}
          </>,
          'button',
        )}
      </header>
      <div className="stage">
        <Cover picture={item.picture} kind={item.kind} title={item.title} size="l" alt={item.title} isMoving />
      </div>
      <div className="sheet-like">
        <div className="heading">
          <h1>{item.title}</h1>
          <p className="summary">{summaryOfItem(item, season) || kindOf(item.kind).name[language]}</p>
        </div>
        <section className="about">
          <h2>{t.myCopy}</h2>
          {Object.keys(item.copy).length > 0 ? (
            <Facts fields={copyOf(item.kind)} values={item.copy} />
          ) : (
            <p>
              {t.nothingAboutCopy} {toEdit(t.fillInCopy, 'more')}
            </p>
          )}
        </section>
        <section className="about">
          <h2>{t.details}</h2>
          <Facts fields={detailsOf(item.kind)} values={item.details} barcode={item.barcode} />
        </section>
        {copies.length > 0 && (
          <section className="about">
            <h2>{t.otherCopies}</h2>
            <ul className="links">
              {copies.map((copy) => (
                <li key={copy.id}>
                  <Link to={`/items/${copy.id}`} onLeave={() => setMoving(copy.id)}>
                    {[copy.copy.location, showDate(copy.addedAt.slice(0, 10), language)].filter(Boolean).join(' · ')}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <Sources id={item.id} />
        <p className="footnote">{t.addedOn(showDate(item.addedAt.slice(0, 10), language))}</p>
      </div>
    </article>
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
    <details className="about sources">
      <summary>
        {t.foundOn} {t.pages(sources.length)}
        <Icon name="down" />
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
