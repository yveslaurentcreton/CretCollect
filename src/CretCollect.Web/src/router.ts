import { startTransition, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

// Which screen is open stands in the address, so the back button of the phone works as everywhere.

let path = window.location.pathname;
const listeners = new Set<() => void>();
const scrolls = new Map<string, number>();

function show(next: string): void {
  path = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const usePath = (): string => useSyncExternalStore(subscribe, () => path);

// The part of the address that says which one of a list is open: "7" in /items/7.
export const partOf = (address: string, index: number): string | undefined => address.split('/').filter(Boolean)[index];

const wantsCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Draws the next screen, and lets the browser move between the two. What has the same view-transition-name in both,
// such as a cover, moves along.
export function change(draw: () => void, kind: 'forward' | 'back' | 'fade' = 'fade'): void {
  if (!('startViewTransition' in document) || wantsCalm() || document.visibilityState !== 'visible') {
    startTransition(draw);
    return;
  }

  document.documentElement.dataset.move = kind;
  const transition = document.startViewTransition(() => flushSync(draw));

  // The movement is left out when the window changes meanwhile, as when the bar of a phone's browser slides away. The
  // next screen is there all the same.
  transition.ready.catch(() => undefined);
  transition.finished.finally(() => delete document.documentElement.dataset.move).catch(() => undefined);
}

export function navigate(next: string, options: { replace?: boolean; kind?: 'forward' | 'back' | 'fade' } = {}): void {
  if (next === path) {
    return;
  }

  scrolls.set(path, window.scrollY);
  const isDeeper = next.split('/').length > path.split('/').length || path === '/';
  change(
    () => {
      window.history[options.replace ? 'replaceState' : 'pushState']({ isOurs: true }, '', next);
      show(next);
      window.scrollTo(0, 0);
    },
    options.kind ?? (isDeeper && next !== '/' ? 'forward' : 'fade'),
  );
}

// One step back when that stays within the app, and otherwise to the screen above this one.
export function goBack(above: string): void {
  if ((window.history.state as { isOurs?: boolean } | null)?.isOurs) {
    window.history.back();
  } else {
    navigate(above, { replace: true, kind: 'back' });
  }
}

window.history.scrollRestoration = 'manual';
window.addEventListener('popstate', (event) => {
  const next = window.location.pathname;
  scrolls.set(path, window.scrollY);
  const draw = () => {
    show(next);
    window.scrollTo(0, scrolls.get(next) ?? 0);
  };

  // An iPhone shows a movement of its own while someone swipes back; a second one would play the same again.
  if (event.hasUAVisualTransition) {
    flushSync(draw);
  } else {
    change(draw, 'back');
  }
});
