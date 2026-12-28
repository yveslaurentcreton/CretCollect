import { useState } from 'react';
import { addItem } from '../actions';
import { ApiError, type Kind } from '../api';
import { Cover } from '../parts/Cover';
import { CoverSheet } from '../parts/CoverSheet';
import { CopyFields, DetailFields, type Changes, type ItemValues } from '../parts/Fields';
import { Icon } from '../parts/Icon';
import { preferences } from '../preferences';
import { goBack, navigate } from '../router';
import { useTexts } from '../texts';
import { withChanges } from './ItemScreen';

// For what has no barcode and is not worth looking up.
export function AddScreen() {
  const t = useTexts();
  const { scanKind, scanCopy } = preferences();
  const [values, setValues] = useState<ItemValues>({ kind: scanKind ?? 'game', title: '', barcode: '', details: {} });
  const [copy, setCopy] = useState<Changes>(scanCopy);
  const [pictureId, setPictureId] = useState('');
  const [errors, setErrors] = useState<Readonly<Record<string, string[]>>>({});
  const [isChoosingCover, setIsChoosingCover] = useState(false);

  const save = async () => {
    const result = await addItem({ ...values, copy, ...(pictureId !== '' && { pictureId }) });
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
          <Cover picture={pictureId === '' ? null : { id: pictureId, width: 3, height: 4, color: '#808080' }} kind={values.kind as Kind} title={values.title} size="l" />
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
      {isChoosingCover && <CoverSheet hasPicture={pictureId !== ''} onChoose={setPictureId} onClose={() => setIsChoosingCover(false)} />}
    </article>
  );
}
