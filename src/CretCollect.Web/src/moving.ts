import { useSyncExternalStore } from 'react';

// Which cover in a list belongs to the screen that opens or closes. Only that one moves along; the browser takes one
// element per name.
let moving: string | null = null;
const listeners = new Set<() => void>();

export function setMoving(id: string): void {
  moving = id;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useMoving = (): string | null => useSyncExternalStore(subscribe, () => moving);

export const useIsMoving = (id: string): boolean => useSyncExternalStore(subscribe, () => moving === id);
