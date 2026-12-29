import type { FieldValues, Kind } from '../api';
import { detailsOf, summaryOf, type Language } from '../fields';
import { usePreferences, type Preferences } from '../preferences';
import { en, type Texts } from './en';
import { nl } from './nl';

const texts: Record<Language, Texts> = { en, nl };

export const languageOf = ({ language }: Preferences): Language => language ?? (navigator.language.toLowerCase().startsWith('nl') ? 'nl' : 'en');

export const useLanguage = (): Language => languageOf(usePreferences());

export const useTexts = (): Texts => texts[useLanguage()];

export const textsIn = (language: Language): Texts => texts[language];

// What stands under a title, of an item or of what was found.
export function useSummaryOf(): (thing: { kind: Kind; details: FieldValues }) => string {
  const language = useLanguage();
  const season = detailsOf('film').find(({ key }) => key === 'season')?.name[language] ?? '';
  return ({ kind, details }) => summaryOf(kind, details, season);
}
