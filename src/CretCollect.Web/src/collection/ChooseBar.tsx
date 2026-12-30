import { useEffect, useMemo, useState } from 'react';
import { changeItems } from '../actions';
import { ApiError, type FieldValue, type Item } from '../api';
import { copyOf, detailsOf, isEmpty, type Field } from '../fields';
import { FieldInput } from '../parts/FieldInput';
import { usualFields } from '../parts/Fields';
import { Icon } from '../parts/Icon';
import { Sheet } from '../parts/Sheet';
import { goBack } from '../router';
import { fieldsOfAll, sharedOf, type ChangesOfAll, type Part } from '../several';
import { useStore } from '../store/store';
import { useTexts } from '../texts';
import { chooseOnly, useChosen } from './chosen';

const stop = () => goBack('/');

// In the place of the bar while items are chosen: how many, and what can be done with them.
export function ChooseBar({ found }: { found: readonly Item[] }) {
  const t = useTexts();
  const chosen = useChosen();
  const items = useStore((state) => state.items);
  const [isChanging, setIsChanging] = useState(false);

  // One that was deleted on another device in the meantime does not count.
  const those = useMemo(() => items.filter(({ id }) => chosen.has(id)), [items, chosen]);
  const hasAll = found.length > 0 && found.every(({ id }) => chosen.has(id));
  useEffect(() => {
    const onKey = ({ key, target }: KeyboardEvent) => {
      if (key === 'Escape' && !(target as HTMLElement).closest('dialog, input')) {
        stop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <div className="choose" role="group" aria-label={t.choose}>
        <button type="button" className="plain stop" aria-label={t.stopChoosing} onClick={stop}>
          <Icon name="close" />
        </button>
        <p role="status">{t.chosen(those.length)}</p>
        <button type="button" className="plain" onClick={() => chooseOnly(hasAll ? [] : [...chosen, ...found.map(({ id }) => id)])}>
          {hasAll ? t.none : t.all}
        </button>
        <button type="button" className="main" disabled={those.length === 0} onClick={() => setIsChanging(true)}>
          {t.change}
        </button>
      </div>
      {isChanging && those.length > 0 && <ChangeSheet items={those} onClose={() => setIsChanging(false)} />}
    </>
  );
}

// A label is what several often get at once.
const usualForSeveral: ReadonlySet<string> = new Set([...usualFields, 'tags']);

const isSame = (value: FieldValue | null, other: FieldValue | undefined): boolean => JSON.stringify(value) === JSON.stringify(other ?? null);

// What is filled in here goes to all of them. What nobody touches stays as it is in each.
function ChangeSheet({ items, onClose }: { items: readonly Item[]; onClose: () => void }) {
  const t = useTexts();
  const [changes, setChanges] = useState<ChangesOfAll>({ details: {}, copy: {} });
  const [errors, setErrors] = useState<Readonly<Record<string, string[]>>>({});
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const copy = fieldsOfAll(items, copyOf);
  const details = fieldsOfAll(items, detailsOf);

  // Whoever gives a field its first value again has not changed it.
  const change = (part: Part, key: string, given: FieldValue | null) => {
    const value = isEmpty(given) ? null : given;
    const others = Object.fromEntries(Object.entries(changes[part]).filter(([other]) => other !== key));
    setChanges({ ...changes, [part]: isSame(value, sharedOf(items, part, key).value) ? others : { ...others, [key]: value } });
    setErrors({});
  };
  const save = async (dialog: HTMLDialogElement | null) => {
    if (Object.keys({ ...changes.copy, ...changes.details }).length === 0) {
      dialog?.close();
      return;
    }

    setIsSaving(true);
    const problem = await changeItems(items, changes);
    setIsSaving(false);
    if (problem instanceof ApiError) {
      setErrors(problem.fields);
    } else {
      dialog?.close();
      stop();
    }
  };
  const fieldOf = (part: Part) => (field: Field) => {
    const { value, isMixed } = sharedOf(items, part, field.key);
    const changed = changes[part][field.key];
    return (
      <FieldInput
        key={field.key}
        field={field}
        value={changed === undefined ? value : (changed ?? undefined)}
        onChange={(given) => change(part, field.key, given)}
        note={isMixed && changed === undefined ? t.differs : undefined}
        error={errors[`${part}.${field.key}`]?.[0]}
        isAlone
      />
    );
  };
  return (
    <Sheet title={t.changeTitle(items.length)} onClose={onClose}>
      <div className="several">
        <p className="quiet-text">{t.changeHint}</p>
        <div className="fields">
          {copy.filter(({ key }) => isOpen || usualForSeveral.has(key)).map(fieldOf('copy'))}
          {!isOpen && (
            <button type="button" className="tool" onClick={() => setIsOpen(true)}>
              {t.more}
              <Icon name="down" isSmall />
            </button>
          )}
        </div>
        {isOpen && details.length > 0 && (
          <>
            <h3>{t.details}</h3>
            <div className="fields">{details.map(fieldOf('details'))}</div>
          </>
        )}
      </div>
      <footer className="actions">
        <button type="button" className="plain" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
          {t.cancel}
        </button>
        <button type="button" className="main" disabled={isSaving} onClick={(event) => void save(event.currentTarget.closest('dialog'))}>
          {t.save}
        </button>
      </footer>
    </Sheet>
  );
}
