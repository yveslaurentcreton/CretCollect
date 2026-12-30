import type { Kind } from '../api';
import { kinds } from '../fields';
import { Duo } from '../parts/Duo';
import { Pick } from '../parts/Pick';
import { prefer, usePreferences } from '../preferences';
import { useLanguage, useTexts } from '../texts';

// What kind of thing is scanned. Saying so finds more of a code that is on several things.
export function KindPick({ kind }: { kind: Kind | null }) {
  const t = useTexts();
  const language = useLanguage();
  const { hiddenKinds } = usePreferences();
  const offered = kinds.filter(({ key }) => key !== 'other' && (key === kind || !hiddenKinds.includes(key)));
  return (
    <Pick<Kind | 'any'>
      label={t.whatDoYouScan}
      options={[{ value: 'any', name: t.anything, icon: <Duo of="all" /> }, ...offered.map(({ key, plural }) => ({ value: key, name: plural[language], icon: <Duo of={key} /> }))]}
      value={kind ?? 'any'}
      onChange={(chosen) => prefer({ scanKind: chosen === 'any' ? null : chosen })}
    />
  );
}
