import type { Item, Kind } from './api.ts';

// A device may leave out kinds of things. What is off is nowhere to be seen, and nothing of it is deleted.

const isShown = (hidden: readonly Kind[]) => ({ kind }: Item) => !hidden.includes(kind);

// When everything there is happens to be off, all of it stays in sight. An app that looks empty would frighten its owner.
export const visibleOf = (items: readonly Item[], hidden: readonly Kind[]): readonly Item[] => (hidden.length === 0 || !items.some(isShown(hidden)) ? items : items.filter(isShown(hidden)));

// Whether something else stays in sight when this one goes off too.
export const canHide = (kind: Kind, items: readonly Item[], hidden: readonly Kind[]): boolean => !items.some((item) => item.kind === kind) || items.some(isShown([...hidden, kind]));
