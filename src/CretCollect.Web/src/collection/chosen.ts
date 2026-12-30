import { useSyncExternalStore } from 'react';
import { choosing, isAt, navigate, onMove } from '../router';
import { orderNow } from './order';

// Which items are chosen, to change them together. Every item listens only to whether it is chosen itself.

let chosen: ReadonlySet<string> = new Set();
// Where a row of them begins.
let last: string | undefined;
const listeners = new Set<() => void>();

function set(ids: Iterable<string>): void {
  chosen = new Set(ids);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const stop = onMove(listener);
  return () => {
    listeners.delete(listener);
    stop();
  };
}

export const useChosen = (): ReadonlySet<string> => useSyncExternalStore(subscribe, () => chosen);

// Null while nothing is being chosen.
export const useChoice = (id: string): boolean | null => useSyncExternalStore(subscribe, () => (isAt(choosing) ? chosen.has(id) : null));

export function beginChoosing(id?: string): void {
  last = id;
  set(id === undefined ? [] : [id]);
  navigate(choosing);
}

export function chooseOnly(ids: Iterable<string>): void {
  last = undefined;
  set(ids);
}

export function choose(id: string): void {
  last = id;
  set(chosen.has(id) ? [...chosen].filter((other) => other !== id) : [...chosen, id]);
}

// Everything from the last one up to this one, as the collection shows them now. Only this one when the last is not shown.
export function chooseUpTo(id: string): void {
  const order = orderNow();
  const to = order.indexOf(id);
  const from = last !== undefined && order.includes(last) ? order.indexOf(last) : to;
  last = id;
  set([...chosen, ...order.slice(Math.min(from, to), Math.max(from, to) + 1)]);
}
