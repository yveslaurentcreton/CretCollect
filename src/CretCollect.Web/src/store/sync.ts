import { api, ApiError, type Code, type Entry, type Item, type Pause } from '../api';
import { withChanges } from '../fields';
import { prefer, preferences } from '../preferences';
import { disk } from './disk';
import { dropItem, getState, putEntry, putItems, setState, type State } from './store';

// Keeps the store, the service and the copy on this device equal.

interface KeptCollection {
  version: string | null;
  items: readonly Item[];
}

const reopenAfter = 4_000;
// The service sends something at least every 20 seconds.
const silence = 45_000;

let events: EventSource | undefined;
let lastHeard = 0;
let isSending = false;
// The changes that arrive while everything is read anew.
let meanwhile: (() => void)[] | undefined;

export async function start(): Promise<void> {
  const [collection, places, entries, outbox, about] = await Promise.all([
    disk.read<KeptCollection>('collection'),
    disk.read<State['places']>('places'),
    disk.read<readonly Entry[]>('entries'),
    disk.read<readonly Code[]>('outbox'),
    disk.read<State['about']>('about'),
  ]);
  setState({
    isLoaded: collection !== undefined,
    items: collection?.items ?? [],
    version: collection?.version ?? null,
    places: places ?? [],
    entries: entries ?? [],
    outbox: outbox ?? [],
    about: about ?? null,
  });
  listen();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastHeard > silence) {
      listen();
    }
  });
  window.addEventListener('online', listen);
}

// Everything anew: at the start, and after an interruption in which changes may have been missed.
async function refresh(): Promise<void> {
  const arrived: (() => void)[] = [];
  meanwhile = arrived;
  try {
    const [collection, places, queue, about] = await Promise.all([api.items(getState().version), api.places(), api.queue(), api.about()]);
    if (meanwhile !== arrived) {
      // Another reading began since, and knows more.
      return;
    }

    // An answer may be older than what arrived before it, so that counts once more.
    setState({ ...collection, places, entries: queue.entries, pause: queue.pause, about, isLoaded: true, isFresh: true, isOnline: true });
    arrived.forEach((change) => change());
    keepCollection();
    keepEntries();
    void disk.write('places', getState().places);
    void disk.write('about', about);
    await send();
  } catch (error) {
    if (error instanceof ApiError) {
      setState({ isOnline: false });
      return;
    }

    throw error;
  } finally {
    if (meanwhile === arrived) {
      meanwhile = undefined;
    }
  }
}

function listen(): void {
  events?.close();
  lastHeard = Date.now();
  const source = new EventSource('/api/events');
  events = source;
  const hear = (kind: string, act: (data: string) => void) => {
    source.addEventListener(kind, ({ data }: MessageEvent<string>) => {
      lastHeard = Date.now();
      act(data);
    });
  };
  const on = <T>(kind: string, handle: (change: T) => void) =>
    hear(kind, (data) => {
      const change = JSON.parse(data) as T;
      meanwhile?.push(() => handle(change));
      handle(change);
    });

  // First listen, then read: a change in between then arrives twice instead of never.
  hear('ready', () => void refresh());
  hear('still', () => undefined);
  on<{ items: Item[]; version: string }>('items', ({ items, version }) => {
    putItems(items);
    setState({ version });
    keepCollection();
  });
  on<{ id: string; version: string }>('itemRemoved', ({ id, version }) => {
    dropItem(id);
    setState({ version });
    keepCollection();
  });
  on<{ places: string[]; replaced: string | null; by: string | null }>('places', ({ places, replaced, by }) => {
    setState({ places });
    void disk.write('places', places);

    // What goes along with everything that is scanned on this device.
    const { scanCopy } = preferences();
    if (replaced !== null && scanCopy.location === replaced) {
      prefer({ scanCopy: withChanges(scanCopy, { location: by }) });
    }
  });
  on<Entry>('entry', (entry) => {
    putEntry(entry);
    keepEntries();
  });
  on<{ pause: Pause | null }>('pause', ({ pause }) => setState({ pause }));
  source.onerror = () => {
    setState({ isOnline: false, isLoaded: true });

    // A browser tries again by itself after a lost connection, but not after a refusal.
    if (source.readyState === EventSource.CLOSED && source === events) {
      setTimeout(() => source === events && listen(), reopenAfter);
    }
  };
}

// Puts codes in the queue: on this device at once, and at the service as soon as it answers.
export function enter(codes: Code[]): void {
  setState({ outbox: [...getState().outbox, ...codes] });
  void disk.write('outbox', getState().outbox);
  void send();
}

export async function send(): Promise<void> {
  if (isSending || getState().outbox.length === 0) {
    return;
  }

  isSending = true;
  try {
    while (getState().outbox.length > 0) {
      const codes = getState().outbox.slice(0, 200);
      const entries = await api.enter(codes);
      const sent = new Set(codes.map(({ id }) => id));
      entries.forEach(putEntry);
      setState({ outbox: getState().outbox.filter(({ id }) => !sent.has(id)), isOnline: true });
      await disk.write('outbox', getState().outbox);
    }
  } catch (error) {
    if (!(error instanceof ApiError)) {
      throw error;
    }

    setState({ isOnline: false });
  } finally {
    isSending = false;
  }
}

const later = (write: () => void, wait: number) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(write, wait);
  };
};

// Not at every change: keeping fifty entries at once would write fifty times.
export const keepCollection = later(() => {
  const { items, version } = getState();
  void disk.write('collection', { items, version } satisfies KeptCollection);
}, 400);

const keepEntries = later(() => void disk.write('entries', getState().entries), 400);
