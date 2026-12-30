import type { Entry } from '../api.ts';

export const isBusy = ({ state }: Entry): boolean => state === 'waiting' || state === 'searching';
export const isProblem = ({ state }: Entry): boolean => state === 'notFound' || state === 'failed';

export interface Groups {
  busy: Entry[];
  check: Entry[];
  problem: Entry[];
  ready: Entry[];
}

// The queue by what has to happen, with what came in last first: that is what someone scans now.
export function groupsOf(entries: readonly Entry[]): Groups {
  const latest = entries.toReversed();
  return {
    busy: latest.filter(isBusy),
    check: latest.filter(({ state }) => state === 'check'),
    problem: latest.filter(isProblem),
    ready: latest.filter(({ state }) => state === 'ready'),
  };
}

// What waits for the user, in the order in which it stands there: first what needs a choice, then what was not found.
export function toLookAt(entries: readonly Entry[]): Entry[] {
  const { check, problem } = groupsOf(entries);
  return [...check, ...problem];
}
