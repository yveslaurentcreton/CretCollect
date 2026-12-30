import type { Language } from '../fields';
import { Choices } from '../parts/Choices';
import { Rows } from '../parts/Rows';
import { Switch } from '../parts/Switch';
import { prefer, usePreferences } from '../preferences';
import { useTexts } from '../texts';

export function AppearanceSettings() {
  const t = useTexts();
  const { language, theme, hasSound } = usePreferences();
  return (
    <Rows title={t.look}>
      <li>
        <span>{t.language}</span>
        <Choices<Language | 'auto'>
          label={t.language}
          options={[
            { value: 'auto', name: t.automatic },
            { value: 'nl', name: 'Nederlands' },
            { value: 'en', name: 'English' },
          ]}
          value={language ?? 'auto'}
          onChange={(value) => prefer({ language: value === 'auto' || value === null ? null : value })}
        />
      </li>
      <li>
        <span>{t.lightOrDark}</span>
        <Choices<'auto' | 'light' | 'dark'>
          label={t.lightOrDark}
          options={[
            { value: 'auto', name: t.automatic },
            { value: 'light', name: t.lightLook },
            { value: 'dark', name: t.darkLook },
          ]}
          value={theme ?? 'auto'}
          onChange={(value) => prefer({ theme: value === 'auto' || value === null ? null : value })}
        />
      </li>
      <li>
        <label>
          <span>{t.sound}</span>
          <Switch label={t.sound} isOn={hasSound} onChange={(next) => prefer({ hasSound: next })} />
        </label>
      </li>
    </Rows>
  );
}
