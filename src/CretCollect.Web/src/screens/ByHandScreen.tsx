import { useState } from 'react';
import { addItem } from '../actions';
import { ApiError, type Picture } from '../api';
import { withChanges, type Changes } from '../fields';
import { usePaper } from '../paper';
import { CoverButton } from '../parts/CoverSheet';
import { CopyFields, DetailFields, type ItemValues } from '../parts/Fields';
import { Form } from '../parts/Form';
import { preferences } from '../preferences';
import { goBack, navigate } from '../router';
import { useTexts } from '../texts';

// For what has no barcode and is not worth looking up.
export function ByHandScreen() {
  const t = useTexts();
  const { scanKind, scanCopy } = preferences();
  const [values, setValues] = useState<ItemValues>({ kind: scanKind ?? 'game', title: '', barcode: '', details: {} });
  const [copy, setCopy] = useState<Changes>(scanCopy);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [errors, setErrors] = useState<Readonly<Record<string, string[]>>>({});
  usePaper(picture?.color, 'pale');

  const save = async () => {
    const result = await addItem({ ...values, copy, ...(picture && { pictureId: picture.id }) });
    if (result instanceof ApiError) {
      setErrors(result.fields);
    } else {
      navigate(`/items/${result.id}`, { replace: true });
    }
  };
  return (
    <Form
      above="/add"
      name={t.add}
      title={values.title || t.addByHand}
      cover={<CoverButton picture={picture} onChoose={setPicture} />}
      wayOut={{ name: t.cancel, run: () => goBack('/add') }}
      nextStep={{ name: t.keep, run: () => void save(), isOff: values.title === '' }}
    >
      <section className="panel">
        <h2>{t.details}</h2>
        <DetailFields values={values} onChange={({ details, ...rest }) => setValues((previous) => ({ ...previous, ...rest, details: withChanges(previous.details, details) }))} errors={errors} />
      </section>
      <section className="panel">
        <h2>{t.myCopy}</h2>
        <CopyFields kind={values.kind} values={withChanges({}, copy)} onChange={(change) => setCopy((previous) => ({ ...previous, ...change }))} errors={errors} />
      </section>
    </Form>
  );
}
