import { kinds } from '../fields';
import { Duo } from '../parts/Duo';
import { Rows } from '../parts/Rows';
import { Switch } from '../parts/Switch';
import { prefer, usePreferences } from '../preferences';
import { useStore } from '../store/store';
import { useLanguage, useTexts } from '../texts';
import { canHide } from '../visible';

// Which kinds of things this device shows, and whether they stand at the top of the collection.
export function KindSettings() {
  const t = useTexts();
  const language = useLanguage();
  const { hiddenKinds, hasKinds } = usePreferences();
  const items = useStore((state) => state.items);
  const countOf = (key: string) => items.filter(({ kind }) => kind === key).length;
  const isSingle = kinds.filter(({ key }) => !hiddenKinds.includes(key) && countOf(key) > 0).length < 2;
  return (
    <>
      <Rows title={t.navigation}>
        {kinds.map(({ key, plural }) => {
          const isOn = !hiddenKinds.includes(key);
          return (
            <li key={key} data-off={!isOn || undefined}>
              <label>
                <Duo of={key} />
                <span>{plural[language]}</span>
                <small>{t.itemsThere(countOf(key))}</small>
                <Switch label={plural[language]} isOn={isOn} isFixed={isOn && !canHide(key, items, hiddenKinds)} onChange={(next) => prefer({ hiddenKinds: next ? hiddenKinds.filter((kind) => kind !== key) : [...hiddenKinds, key] })} />
              </label>
            </li>
          );
        })}
      </Rows>
      <p className="hint">{t.kindsHint}</p>
      <Rows>
        <li>
          <label>
            <span>
              {t.kindsOnTop}
              <small>{isSingle ? t.kindsAreGone : hasKinds ? t.kindsWillGo : t.kindsInFilter}</small>
            </span>
            <Switch label={t.kindsOnTop} isOn={hasKinds} onChange={(next) => prefer({ hasKinds: next })} />
          </label>
        </li>
      </Rows>
    </>
  );
}
