import { useSyncExternalStore } from 'react';
import type { Item } from '../api';
import { useStore } from '../store/store';

// The order in which the collection shows its items now, so that an item knows which one stands before it and after it.
let order: readonly string[] = [];
const listeners = new Set<() => void>();

export function setOrder(items: readonly Item[]): void {
  order = items.map(({ id }) => id);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const orderNow = (): readonly string[] => order;

export interface Neighbours {
  before: Item | undefined;
  after: Item | undefined;
}

export function useNeighbours(id: string): Neighbours {
  const ids = useSyncExternalStore(subscribe, () => order);
  const items = useStore((state) => state.items);
  const at = ids.indexOf(id);
  const find = (index: number) => (at === -1 ? undefined : items.find((item) => item.id === ids[index]));
  return { before: find(at - 1), after: find(at + 1) };
}
