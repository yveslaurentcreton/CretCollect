import { useSyncExternalStore } from 'react';
import type { FieldValues, Kind } from './api';
import type { Sort } from './collection/browse';
import type { Language } from './fields';

// How this device shows and does things. It stays on the device.
export interface Preferences {
  language: Language | null;
  theme: 'light' | 'dark' | null;
  view: 'covers' | 'list' | 'spines';
  sort: Sort;
  // The other way around than usual.
  isReversed: boolean;
  shelfOrder: 'format' | 'title' | 'color';
  // How small the covers are, from 0 to 3.
  density: number;
  hasSound: boolean;
  // Kinds of things that this device leaves out.
  hiddenKinds: Kind[];
  // Whether the kinds stand at the top of the collection. With one of them they never do.
  hasKinds: boolean;
  // Whether a larger screen opens its camera by itself. A phone always does.
  hasCamera: boolean;
  scanKind: Kind | null;
  // What holds for everything that is scanned now.
  scanCopy: FieldValues;
  cameraId: string | null;
}

const key = 'preferences';
const standard: Preferences = { language: null, theme: null, view: 'covers', sort: 'added', isReversed: false, shelfOrder: 'format', density: 1, hasSound: true, hiddenKinds: [], hasKinds: true, hasCamera: false, scanKind: null, scanCopy: {}, cameraId: null };

function load(): Preferences {
  try {
    return { ...standard, ...(JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Preferences>) };
  } catch {
    return standard;
  }
}

let current = load();
const listeners = new Set<() => void>();

export const preferences = (): Preferences => current;

export function prefer(change: Partial<Preferences>): void {
  current = { ...current, ...change };
  try {
    localStorage.setItem(key, JSON.stringify(current));
  } catch {
    // Without storage the choice holds until the app is closed.
  }

  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const usePreferences = (): Preferences => useSyncExternalStore(subscribe, preferences);
