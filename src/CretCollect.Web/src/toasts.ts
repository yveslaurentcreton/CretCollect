import { useSyncExternalStore } from 'react';

// Short messages at the bottom of the screen, with at most one thing to do about them.
export interface Toast {
  id: number;
  text: string;
  // What happened along with it.
  more?: string | undefined;
  // Something was done, or something went wrong. Otherwise it is only good to know.
  isDone?: boolean;
  isProblem?: boolean;
  action?: { name: string; run: () => void };
}

const shownFor = 5_000;
let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(toast: Toast | null): void {
  current = toast;
  listeners.forEach((listener) => listener());
}

export function showToast(toast: Omit<Toast, 'id'>): void {
  clearTimeout(timer);
  set({ ...toast, id: (current?.id ?? 0) + 1 });
  timer = setTimeout(() => set(null), shownFor);
}

export function hideToast(): void {
  clearTimeout(timer);
  set(null);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useToast = (): Toast | null => useSyncExternalStore(subscribe, () => current);
