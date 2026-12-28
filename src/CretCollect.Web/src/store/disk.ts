// What the device keeps by itself: the collection as it was last seen, and codes that were not sent yet. A browser may
// refuse to store anything, in a private window for example. Then the app works on, without a memory.

const database = 'collection';
const box = 'kept';

let opened: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(box);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The storage of the browser did not open.'));
  });
  return opened;
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const store = (await open()).transaction(box, mode).objectStore(box);
    return await new Promise((resolve, reject) => {
      const request = action(store);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('The storage of the browser refused.'));
    });
  } catch {
    return undefined;
  }
}

export const disk = {
  read: async <T>(key: string): Promise<T | undefined> => (await run('readonly', (store) => store.get(key))) as T | undefined,
  write: async (key: string, value: unknown): Promise<void> => void (await run('readwrite', (store) => store.put(value, key))),
};
