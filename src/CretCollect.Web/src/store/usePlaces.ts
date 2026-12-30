import { useMemo } from 'react';
import { placesOf, type Place } from '../places';
import { useLanguage } from '../texts';
import { useStore } from './store';

export function usePlaces(): Place[] {
  const language = useLanguage();
  const listed = useStore((state) => state.places);
  const items = useStore((state) => state.items);
  return useMemo(() => placesOf(listed, items, language), [listed, items, language]);
}
