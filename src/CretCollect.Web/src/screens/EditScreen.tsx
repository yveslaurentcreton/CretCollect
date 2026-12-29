import { useEffect, useState } from 'react';
import { changeItem, deleteItem, tellUnsaved } from '../actions';
import { ApiError, type Item } from '../api';
import { noChanges, unsaved, type ItemChanges } from '../editing';
import { copyOf, detailsOf, only, withChanges } from '../fields';
import { usePaper } from '../paper';
import { CoverButton } from '../parts/CoverSheet';
import { CopyFields, DetailFields, type ItemValues } from '../parts/Fields';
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
  const [isDeleting, setIsDeleting] = useState(false);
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
  usePaper(picture?.color);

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
    setIsDeleting(false);
    unsaved.delete(item.id);
    if (await deleteItem(item)) {
      goBack('/', 2);
    } else if (changes !== noChanges) {
      unsaved.set(item.id, changes);
    }
  };

  return (
    <article className="item form">
      <div className="stage">
        <CoverButton picture={picture} title={values.title} onChoose={(chosen) => edit({ picture: chosen })} />
      </div>
      <div className="about">
        <h1 className="visually-hidden">
          {t.edit}: {item.title}
        </h1>
        <section>
          <h2>{t.myCopy}</h2>
          <CopyFields kind={values.kind} values={withChanges(item.copy, changes.copy)} onChange={(copy) => edit({ copy: { ...changes.copy, ...copy } })} errors={errors} isComplete />
        </section>
        <section>
          <h2>{t.details}</h2>
          <DetailFields values={values} onChange={({ details, ...rest }) => edit({ ...rest, details: { ...changes.details, ...details } })} errors={errors} />
        </section>
        <button type="button" className="soft danger" onClick={() => setIsDeleting(true)}>
          {t.deleteFromCollection}
        </button>
      </div>
      <footer className="actions">
        <button type="button" onClick={() => goBack(above)}>
          {t.cancel}
        </button>
        <button type="button" className="main" disabled={values.title === '' || isSaving} onClick={() => void save()}>
          {t.save}
        </button>
      </footer>
      {isDeleting && (
        <Sheet title={t.deleteTitle(item.title)} onClose={() => setIsDeleting(false)}>
          <p>{t.deleteText}</p>
          <footer className="actions">
            <button type="button" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
              {t.cancel}
            </button>
            <button type="button" className="main danger" onClick={() => void remove()}>
              {t.delete}
            </button>
          </footer>
        </Sheet>
      )}
    </article>
  );
}
