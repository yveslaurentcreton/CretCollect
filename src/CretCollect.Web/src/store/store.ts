import { useSyncExternalStore } from 'react';
import type { About, Code, Entry, Item, Pause } from '../api';

// Everything the screens show. It is replaced as a whole, never changed in place, so a screen redraws only for what it
// uses.
export interface State {
  // Whether the copy on this device was read, so an empty collection can be told from one that is not there yet.
  isLoaded: boolean;
  // Whether the service answered since the app was opened.
  isFresh: boolean;
  isOnline: boolean;
  items: readonly Item[];
  version: string | null;
  // The ones that the user listed. An item may stand somewhere else.
  places: readonly string[];
  entries: readonly Entry[];
  pause: Pause | null;
  // Codes that the service does not have yet.
  outbox: readonly Code[];
  about: About | null;
}

let state: State = {
  isLoaded: false,
  isFresh: false,
  isOnline: true,
  items: [],
  version: null,
  places: [],
  entries: [],
  pause: null,
  outbox: [],
  about: null,
};

const listeners = new Set<() => void>();

export const getState = (): State => state;

export function setState(change: Partial<State>): void {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// "select" has to give the same value for the same state, not a new object every time.
export const useStore = <T>(select: (state: State) => T): T => useSyncExternalStore(subscribe, () => select(state));

export const useItem = (id: string): Item | undefined => useStore(({ items }) => items.find((item) => item.id === id));
export const useEntry = (id: string): Entry | undefined => useStore(({ entries }) => entries.find((entry) => entry.id === id));

// All at once, because the collection is drawn anew for each change of it. A new one goes first.
export function putItems(items: readonly Item[]): void {
  const added = new Map(items.map((item) => [item.id, item]));
  const known = state.items.map((item) => {
    const changed = added.get(item.id);
    added.delete(item.id);
    return changed ?? item;
  });
  setState({ items: [...added.values(), ...known] });
}

export const putItem = (item: Item): void => putItems([item]);

export function dropItem(id: string): void {
  setState({ items: state.items.filter((item) => item.id !== id) });
}

// An answer and an event about the same change may arrive in either order, so an older one is ignored.
export function putEntry(entry: Entry): void {
  const known = state.entries.find(({ id }) => id === entry.id);
  if (known !== undefined && Date.parse(known.changedAt) > Date.parse(entry.changedAt)) {
    return;
  }

  const others = state.entries.filter(({ id }) => id !== entry.id);
  const isOpen = entry.state !== 'kept' && entry.state !== 'removed';
  setState({
    entries: isOpen ? [...others, entry].sort((left, right) => left.position - right.position) : others,
    outbox: state.outbox.filter(({ id }) => id !== entry.id),
  });
}
