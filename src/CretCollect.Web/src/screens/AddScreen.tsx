import { useState } from 'react';
import { addItem } from '../actions';
import { ApiError, type Picture } from '../api';
import { withChanges, type Changes } from '../fields';
import { Cover } from '../parts/Cover';
import { CoverSheet } from '../parts/CoverSheet';
import { CopyFields, DetailFields, type ItemValues } from '../parts/Fields';
import { Icon } from '../parts/Icon';
import { preferences } from '../preferences';
import { goBack, navigate } from '../router';
import { useTexts } from '../texts';

// For what has no barcode and is not worth looking up.
export function AddScreen() {
  const t = useTexts();
  const { scanKind, scanCopy } = preferences();
  const [values, setValues] = useState<ItemValues>({ kind: scanKind ?? 'game', title: '', barcode: '', details: {} });
  const [copy, setCopy] = useState<Changes>(scanCopy);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [errors, setErrors] = useState<Readonly<Record<string, string[]>>>({});
  const [isChoosingCover, setIsChoosingCover] = useState(false);

  const save = async () => {
    const result = await addItem({ ...values, copy, ...(picture && { pictureId: picture.id }) });
    if (result instanceof ApiError) {
      setErrors(result.fields);
    } else {
      navigate(`/items/${result.id}`, { replace: true });
    }
  };
  return (
    <article className="item review">
      <header className="screen-top over">
        <button type="button" className="round" aria-label={t.back} onClick={() => goBack('/')}>
          <Icon name="back" />
        </button>
      </header>
      <div className="stage">
        <button type="button" className="cover-button" aria-label={t.changeCover} onClick={() => setIsChoosingCover(true)}>
          <Cover picture={picture} kind={values.kind} title={values.title} size="l" />
          <Icon name="camera" />
        </button>
      </div>
      <div className="sheet-like">
        <div className="heading">
          <h1>{values.title || t.addByHand}</h1>
        </div>
        <section className="part">
          <h2>{t.details}</h2>
          <DetailFields values={values} onChange={({ details, ...rest }) => setValues((previous) => ({ ...previous, ...rest, details: withChanges(previous.details, details) }))} errors={errors} />
        </section>
        <section className="part">
          <h2>{t.myCopy}</h2>
          <CopyFields kind={values.kind} values={withChanges({}, copy)} onChange={(change) => setCopy((previous) => ({ ...previous, ...change }))} errors={errors} />
        </section>
      </div>
      <footer className="bottom-actions">
        <button type="button" onClick={() => goBack('/')}>
          {t.cancel}
        </button>
        <button type="button" className="primary" disabled={values.title === ''} onClick={() => void save()}>
          <Icon name="check" />
          {t.keep}
        </button>
      </footer>
      {isChoosingCover && <CoverSheet hasPicture={picture !== null} onChoose={setPicture} onClose={() => setIsChoosingCover(false)} />}
    </article>
  );
}
