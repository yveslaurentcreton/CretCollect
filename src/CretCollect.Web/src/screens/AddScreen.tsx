import { useState } from 'react';
import { addItem } from '../actions';
import { ApiError, type Picture } from '../api';
import { withChanges, type Changes } from '../fields';
import { usePaper } from '../paper';
import { CoverButton } from '../parts/CoverSheet';
import { CopyFields, DetailFields, type ItemValues } from '../parts/Fields';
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
  usePaper(picture?.color);

  const save = async () => {
    const result = await addItem({ ...values, copy, ...(picture && { pictureId: picture.id }) });
    if (result instanceof ApiError) {
      setErrors(result.fields);
    } else {
      navigate(`/items/${result.id}`, { replace: true });
    }
  };
  return (
    <article className="item form">
      <div className="stage">
        <CoverButton picture={picture} title={values.title} onChoose={setPicture} />
      </div>
      <div className="about">
        <h1>{values.title || t.addByHand}</h1>
        <section>
          <h2>{t.details}</h2>
          <DetailFields values={values} onChange={({ details, ...rest }) => setValues((previous) => ({ ...previous, ...rest, details: withChanges(previous.details, details) }))} errors={errors} />
        </section>
        <section>
          <h2>{t.myCopy}</h2>
          <CopyFields kind={values.kind} values={withChanges({}, copy)} onChange={(change) => setCopy((previous) => ({ ...previous, ...change }))} errors={errors} />
        </section>
      </div>
      <footer className="actions">
        <button type="button" onClick={() => goBack('/')}>
          {t.cancel}
        </button>
        <button type="button" className="main" disabled={values.title === ''} onClick={() => void save()}>
          {t.keep}
        </button>
      </footer>
    </article>
  );
}
