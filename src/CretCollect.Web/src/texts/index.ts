import type { Language } from '../fields';
import { usePreferences, type Preferences } from '../preferences';
import { en, type Texts } from './en';
import { nl } from './nl';

const texts: Record<Language, Texts> = { en, nl };

export const languageOf = ({ language }: Preferences): Language => language ?? (navigator.language.toLowerCase().startsWith('nl') ? 'nl' : 'en');

export const useLanguage = (): Language => languageOf(usePreferences());

export const useTexts = (): Texts => texts[useLanguage()];

export const textsIn = (language: Language): Texts => texts[language];
