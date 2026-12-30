import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

// Which screen is open stands in the address, so the back button of the phone works as everywhere.

// Scanning and the queue had an address of their own before they became one screen.
let path = window.location.pathname.replace(/^\/(scan|queue)(?=\/|$)/, '/add');
if (path !== window.location.pathname) {
  window.history.replaceState(window.history.state, '', path);
}

const listeners = new Set<() => void>();
const scrolls = new Map<string, number>();

// Draws it at once, so that the next screen is there to scroll in.
function show(next: string): void {
  path = next;
  flushSync(() => listeners.forEach((listener) => listener()));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const usePath = (): string => useSyncExternalStore(subscribe, () => path);
export const isAt = (address: string): boolean => path === address;
export const useIsAt = (address: string): boolean => useSyncExternalStore(subscribe, () => isAt(address));
export { subscribe as onMove };

// Choosing items to change happens in the collection itself: only the address is another, so that going back ends it.
export const choosing = '/choose';
const screenOf = (address: string): string => (address === choosing ? '/' : address);

// The part of the address that says which one of a list is open: "7" in /items/7.
export const partOf = (address: string, index: number): string | undefined => address.split('/').filter(Boolean)[index];

export const wantsCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canMove = () => 'startViewTransition' in document && !wantsCalm() && document.visibilityState === 'visible';

// What holds one item or several in the collection. A browser leaves out the inside of those that are out of sight.
const holders = '.covers li, .line, .board';

// Draws the next screen, and lets the browser move between the two. What has the same view-transition-name in both,
// such as a cover, moves along.
function change(draw: () => void): void {
  if (!canMove()) {
    draw();
    return;
  }

  let holder: HTMLElement | null | undefined;
  const transition = document.startViewTransition(() => {
    draw();

    // The place in the collection that a cover goes back to was not judged to be in sight yet, and would be left out.
    holder = document.querySelector('[style*="view-transition-name: cover"]')?.closest<HTMLElement>(holders);
    holder?.style.setProperty('content-visibility', 'visible');
  });

  // The movement is left out when the window changes meanwhile, as when the bar of a phone's browser slides away. The
  // next screen is there all the same.
  transition.ready.catch(() => undefined);
  transition.finished.finally(() => holder?.style.removeProperty('content-visibility')).catch(() => undefined);
}

// More than these at once would make a phone stutter.
const mostMoving = 36;

let named: { element: HTMLElement; holder: HTMLElement }[] = [];
let lastArranged: ViewTransition | undefined;

function forgetNames(): void {
  for (const { element, holder } of named) {
    element.style.removeProperty('view-transition-name');
    holder.style.removeProperty('content-visibility');
  }

  named = [];
}

// What is in sight gets a name to be recognized by: everything that stands for an item, or only for these ones. Only the
// holders are measured, because measuring what is in them would have the browser draw all of it.
function nameInSight(ids?: ReadonlySet<string | undefined>): Set<string | undefined> {
  forgetNames();
  for (const holder of document.querySelectorAll<HTMLElement>(holders)) {
    const { top, bottom } = holder.getBoundingClientRect();
    if (top > window.innerHeight || named.length >= mostMoving) {
      break;
    }

    if (bottom > 0) {
      const inside = [...holder.querySelectorAll<HTMLElement>('[data-moves]')].filter(({ dataset }) => ids?.has(dataset.moves) ?? true);
      named.push(...inside.map((element) => ({ element, holder })));
    }
  }

  for (const { element, holder } of named) {
    element.style.setProperty('view-transition-name', `item-${element.dataset.moves}`);

    // One that is new was not judged to be in sight yet, and would stay behind.
    holder.style.setProperty('content-visibility', 'visible');
  }

  return new Set(named.map(({ element }) => element.dataset.moves));
}

// Shows the same items in another way or another order. What stays in sight goes to its new place.
export function rearrange(draw: () => void): void {
  if (!canMove()) {
    draw();
    return;
  }

  const ids = nameInSight();
  const transition = document.startViewTransition(() => {
    flushSync(draw);
    nameInSight(ids);
  });
  lastArranged = transition;
  transition.ready.catch(() => undefined);
  transition.finished.finally(() => transition === lastArranged && forgetNames()).catch(() => undefined);
}

// How many of the screens before this one are ours, so that going back never leaves the app by surprise.
const depth = (): number => (window.history.state as { depth?: number } | null)?.depth ?? 0;

// A field hands over what was typed when it loses the focus. A screen that goes away would take it along unsaid.
function leaveField(): void {
  if (document.activeElement instanceof HTMLElement && document.activeElement.matches('input, textarea')) {
    document.activeElement.blur();
  }
}

// Whether the screen that is open came in the place of the one that was opened.
let hasTurned = false;

export function navigate(next: string, options: { replace?: boolean } = {}): void {
  if (next === path) {
    return;
  }

  leaveField();
  scrolls.set(screenOf(path), window.scrollY);
  hasTurned = false;
  const isSameScreen = screenOf(next) === screenOf(path);
  const draw = () => {
    window.history[options.replace ? 'replaceState' : 'pushState']({ depth: options.replace ? depth() : depth() + 1 }, '', next);
    show(next);
    if (!isSameScreen) {
      window.scrollTo(0, 0);
    }
  };
  if (isSameScreen) {
    draw();
  } else {
    change(draw);
  }
}

// Another one of the same screens takes the place of this one, which shows that by itself.
export function turnTo(next: string): void {
  window.history.replaceState({ depth: depth() }, '', next);
  hasTurned = true;
  show(next);
}

// One step back or more when that stays within the app, and otherwise to the screen above this one.
export function goBack(above: string, steps = 1): void {
  if (depth() >= steps) {
    window.history.go(-steps);
  } else {
    navigate(above, { replace: true });
  }
}

window.history.scrollRestoration = 'manual';
window.addEventListener('popstate', (event) => {
  const next = window.location.pathname;
  const left = path;
  leaveField();
  scrolls.set(screenOf(left), window.scrollY);
  const draw = () => {
    show(next);
    window.scrollTo(0, scrolls.get(screenOf(next)) ?? 0);

    // Whoever turned to another one in the meantime comes back to that one.
    if (hasTurned) {
      hasTurned = false;
      document.querySelector(`main a[href="${left}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  };

  // An iPhone shows a movement of its own while someone swipes back; a second one would play the same again.
  if (event.hasUAVisualTransition || screenOf(next) === screenOf(left)) {
    draw();
  } else {
    change(draw);
  }
});
