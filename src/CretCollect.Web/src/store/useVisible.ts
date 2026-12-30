import { useMemo } from 'react';
import type { Item } from '../api';
import { usePreferences } from '../preferences';
import { visibleOf } from '../visible';
import { useStore } from './store';

// The items of the kinds that this device shows.
export function useVisible(): readonly Item[] {
  const { hiddenKinds } = usePreferences();
  const items = useStore((state) => state.items);
  return useMemo(() => visibleOf(items, hiddenKinds), [items, hiddenKinds]);
}
