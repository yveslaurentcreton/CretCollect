import { useEffect, useState, type CSSProperties } from 'react';
import { changeItem, deleteItem, tellUnsaved } from '../actions';
import { ApiError, type Item } from '../api';
import { noChanges, unsaved, type ItemChanges } from '../editing';
import { copyOf, detailsOf, only, withChanges } from '../fields';
import { Cover } from '../parts/Cover';
import { CoverSheet } from '../parts/CoverSheet';
import { CopyFields, DetailFields, type ItemValues } from '../parts/Fields';
import { Icon } from '../parts/Icon';
import { Sheet } from '../parts/Sheet';
import { goBack } from '../router';
import { useItem } from '../store/store';
import { useTexts } from '../texts';
import { ItemGone } from './ItemScreen';

export function EditScreen({ id }: { id: string }) {
  const item = useItem(id);
  return item === undefined ? <ItemGone /> : <Edit item={item} />;
}

function Edit({ item }: { item: Item }) {
  const t = useTexts();
  const above = `/items/${item.id}`;
  const [changes, setChanges] = useState(unsaved.get(item.id) ?? noChanges);
  const [errors, setErrors] = useState<Readonly<Record<string, string[]>>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [open, setOpen] = useState<'cover' | 'delete' | null>(null);
  useEffect(
    () => () => {
      if (unsaved.has(item.id)) {
        tellUnsaved(item.id);
      }
    },
    [item.id],
  );

  const edit = (change: Partial<ItemChanges>) => {
    const changed = { ...changes, ...change };
    unsaved.set(item.id, changed);
    setChanges(changed);
    setErrors({});
  };
  const values: ItemValues = {
    kind: changes.kind ?? item.kind,
    title: changes.title ?? item.title,
    barcode: changes.barcode ?? item.barcode ?? '',
    details: withChanges(item.details, changes.details),
  };
  const picture = changes.picture === undefined ? item.picture : changes.picture;

  const save = async () => {
    if (changes === noChanges) {
      goBack(above);
      return;
    }

    setIsSaving(true);
    const { kind, title, barcode } = changes;
    const change = {
      details: only(detailsOf(values.kind), changes.details),
      copy: only(copyOf(values.kind), changes.copy),
      ...(kind && { kind }),
      ...(title !== undefined && { title }),
      ...(barcode !== undefined && { barcode }),
      ...(changes.picture !== undefined && { pictureId: changes.picture?.id ?? '' }),
    };
    const result = await changeItem(item, change, picture);
    setIsSaving(false);
    if (result instanceof ApiError) {
      setErrors(result.fields);
    } else {
      unsaved.delete(item.id);
      goBack(above);
    }
  };

  const remove = async () => {
    setOpen(null);
    unsaved.delete(item.id);
    if (await deleteItem(item)) {
      goBack('/', 2);
    } else if (changes !== noChanges) {
      unsaved.set(item.id, changes);
    }
  };

  return (
    <article className="item editing" style={{ '--glow': picture?.color ?? 'transparent' } as CSSProperties}>
      <header className="screen-top over">
        <button type="button" className="round" aria-label={t.back} onClick={() => goBack(above)}>
          <Icon name="back" />
        </button>
      </header>
      <div className="stage">
        <button type="button" className="cover-button" aria-label={t.changeCover} onClick={() => setOpen('cover')}>
          <Cover picture={picture} kind={values.kind} title={values.title} size="l" alt={values.title} isMoving />
          <Icon name="camera" />
        </button>
      </div>
      <div className="sheet-like">
        <h1 className="visually-hidden">
          {t.edit}: {item.title}
        </h1>
        <section className="part">
          <h2>{t.myCopy}</h2>
          <CopyFields kind={values.kind} values={withChanges(item.copy, changes.copy)} onChange={(copy) => edit({ copy: { ...changes.copy, ...copy } })} errors={errors} isComplete />
        </section>
        <section className="part">
          <h2>{t.details}</h2>
          <DetailFields values={values} onChange={({ details, ...rest }) => edit({ ...rest, details: { ...changes.details, ...details } })} errors={errors} />
        </section>
        <button type="button" className="danger" onClick={() => setOpen('delete')}>
          <Icon name="remove" />
          {t.deleteFromCollection}
        </button>
      </div>
      <footer className="bottom-actions">
        <button type="button" onClick={() => goBack(above)}>
          {t.cancel}
        </button>
        <button type="button" className="primary" disabled={values.title === '' || isSaving} onClick={() => void save()}>
          <Icon name="check" />
          {t.save}
        </button>
      </footer>
      {open === 'cover' && <CoverSheet hasPicture={picture !== null} onChoose={(chosen) => edit({ picture: chosen })} onClose={() => setOpen(null)} />}
      {open === 'delete' && (
        <Sheet title={t.deleteTitle(item.title)} onClose={() => setOpen(null)}>
          <p>{t.deleteText}</p>
          <footer className="sheet-actions">
            <button type="button" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
              {t.cancel}
            </button>
            <button type="button" className="danger" onClick={() => void remove()}>
              {t.delete}
            </button>
          </footer>
        </Sheet>
      )}
    </article>
  );
}
