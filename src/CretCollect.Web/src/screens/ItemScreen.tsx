import { useEffect, useState, type CSSProperties } from 'react';
import { changeItem, deleteItem } from '../actions';
import { api, type Item, type Source } from '../api';
import { showBarcode } from '../barcode';
import { showDate } from '../dates';
import { detailsOf, kindOf, summaryOfItem } from '../fields';
import { setMoving } from '../moving';
import { Cover } from '../parts/Cover';
import { CoverSheet } from '../parts/CoverSheet';
import { CopyFields, DetailFields, DetailList, type ItemValues } from '../parts/Fields';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Sheet } from '../parts/Sheet';
import { goBack, navigate } from '../router';
import { useItem, useStore } from '../store/store';
import { useLanguage, useTexts } from '../texts';

export function ItemScreen({ id }: { id: string }) {
  const t = useTexts();
  const item = useItem(id);
  const isLoaded = useStore((state) => state.isLoaded);
  if (item === undefined) {
    return isLoaded ? (
      <div className="empty">
        <p>{t.itemGone}</p>
        <Link to="/" className="button">
          {t.collection}
        </Link>
      </div>
    ) : null;
  }

  return <ItemPage item={item} />;
}

function ItemPage({ item }: { item: Item }) {
  const t = useTexts();
  const language = useLanguage();
  const [open, setOpen] = useState<'cover' | 'delete' | null>(null);
  const [draft, setDraft] = useState<ItemValues | null>(null);
  const others = useStore((state) => state.items);
  const copies = item.barcode === null ? [] : others.filter((other) => other.barcode === item.barcode && other.id !== item.id);
  const season = detailsOf('film').find(({ key }) => key === 'season')?.name[language] ?? '';

  const save = async () => {
    if (draft === null) {
      return;
    }

    const known = new Set([...Object.keys(item.details), ...Object.keys(draft.details)]);
    const details = Object.fromEntries([...known].map((key) => [key, draft.details[key] ?? null]));
    if (await changeItem(item, { kind: draft.kind, title: draft.title, barcode: draft.barcode, details })) {
      setDraft(null);
    }
  };

  return (
    <article className="item" style={{ '--glow': item.picture?.color ?? 'transparent' } as CSSProperties}>
      <header className="screen-top over">
        <button type="button" className="round" aria-label={t.back} onClick={() => goBack('/')}>
          <Icon name="back" />
        </button>
        <button type="button" className="round" aria-label={t.delete} onClick={() => setOpen('delete')}>
          <Icon name="remove" />
        </button>
      </header>
      <div className="stage">
        <button type="button" className="cover-button" aria-label={t.changeCover} onClick={() => setOpen('cover')}>
          <Cover picture={item.picture} kind={item.kind} title={item.title} size="l" alt={item.title} isMoving />
        </button>
      </div>
      <div className="sheet-like">
        <div className="heading">
          <h1>{item.title}</h1>
          <p className="summary">{summaryOfItem(item, season) || kindOf(item.kind).name[language]}</p>
        </div>
        <section className="part">
          <h2>{t.myCopy}</h2>
          <CopyFields kind={item.kind} values={item.copy} onChange={(copy) => void changeItem(item, { copy })} />
        </section>
        <section className="part">
          <header>
            <h2>{t.details}</h2>
            {draft === null && (
              <button type="button" className="quiet" onClick={() => setDraft({ kind: item.kind, title: item.title, barcode: item.barcode ?? '', details: item.details })}>
                <Icon name="edit" />
                {t.edit}
              </button>
            )}
          </header>
          {draft === null ? (
            <DetailList kind={item.kind} details={item.details} barcode={item.barcode} />
          ) : (
            <>
              <DetailFields values={draft} onChange={({ details, ...rest }) => setDraft((previous) => previous && { ...previous, ...rest, details: withChanges(previous.details, details) })} />
              <div className="form-actions">
                <button type="button" onClick={() => setDraft(null)}>
                  {t.cancel}
                </button>
                <button type="button" className="primary" disabled={draft.title === ''} onClick={() => void save()}>
                  {t.save}
                </button>
              </div>
            </>
          )}
        </section>
        {copies.length > 0 && (
          <section className="part">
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
        <p className="footnote">
          {t.addedOn(showDate(item.addedAt.slice(0, 10), language))}
          {item.barcode && <span className="visually-hidden">{showBarcode(item.barcode)}</span>}
        </p>
      </div>
      {open === 'cover' && <CoverSheet hasPicture={item.picture !== null} onChoose={(pictureId) => void changeItem(item, { pictureId })} onClose={() => setOpen(null)} />}
      {open === 'delete' && (
        <Sheet title={t.deleteTitle(item.title)} onClose={() => setOpen(null)}>
          <p>{t.deleteText}</p>
          <footer className="sheet-actions">
            <button type="button" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
              {t.cancel}
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                setOpen(null);
                void deleteItem(item).then((isDeleted) => isDeleted && navigate('/', { replace: true, kind: 'back' }));
              }}
            >
              {t.delete}
            </button>
          </footer>
        </Sheet>
      )}
    </article>
  );
}

export const withChanges = (values: Item['details'], changes: Record<string, Item['details'][string] | null> | undefined): Item['details'] =>
  Object.fromEntries(Object.entries({ ...values, ...changes }).filter((entry): entry is [string, Item['details'][string]] => entry[1] !== null));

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
    <section className="part">
      <h2>{t.foundOn}</h2>
      <ul className="links">
        {sources.map(({ url, title }) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noreferrer">
              {title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
