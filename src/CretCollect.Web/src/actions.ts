import { api, ApiError, type Code, type Entry, type FieldValue, type Item, type ItemInput, type Kind, type OneOfSeveral, type Picture } from './api';
import { readBarcode, isBook } from './barcode';
import { kindOf } from './fields';
import { createId } from './id';
import type { Place } from './places';
import { prefer, preferences } from './preferences';
import { navigate } from './router';
import { changeEach, keepEach, type ChangesOfAll } from './several';
import { dropItem, getState, putEntry, putItem, putItems, setState } from './store/store';
import { enter, keepCollection } from './store/sync';
import { languageOf, textsIn } from './texts';
import { hideToast, showToast } from './toasts';

// What a user can do, with what the screens show meanwhile. A change is shown at once, and taken back when it fails.

const texts = () => textsIn(languageOf(preferences()));

function tellProblem(error: unknown): void {
  if (!(error instanceof ApiError)) {
    throw error;
  }

  showToast({ text: error.isConnection ? texts().noConnection : texts().notSaved, isProblem: true });
}

export function enterCode(text: string, kind: Kind | null): Code {
  const barcode = readBarcode(text);
  const code = { id: createId(), text: text.trim(), kind: barcode !== null && isBook(barcode) ? 'book' : kind, copy: preferences().scanCopy } satisfies Code;
  enter([code]);
  return code;
}

export function enterCodes(lines: string[], kind: Kind | null): void {
  enter(lines.map((text) => ({ id: createId(), text, kind, copy: preferences().scanCopy })));
}

// Something of a kind that this device leaves out puts that kind on again, or it would disappear from sight. Gives what to
// say about that, and what takes it back.
function showKindsOf(items: readonly Item[]): { more: string | undefined; hideAgain: () => void } {
  const { hiddenKinds } = preferences();
  const back = hiddenKinds.filter((kind) => items.some((item) => item.kind === kind));
  if (back.length === 0) {
    return { more: undefined, hideAgain: () => undefined };
  }

  prefer({ hiddenKinds: hiddenKinds.filter((kind) => !back.includes(kind)) });
  const language = languageOf(preferences());
  return { more: texts().shownAgain(back.map((kind) => kindOf(kind).plural[language]).join(', ')), hideAgain: () => prefer({ hiddenKinds }) };
}

export async function changeItem(item: Item, change: ItemInput, picture: Picture | null): Promise<Item | ApiError> {
  putItem(preview(item, change, picture));
  try {
    const changed = await api.changeItem(item.id, change);
    putItem(changed);
    keepCollection();
    const { more } = showKindsOf([changed]);
    if (more !== undefined) {
      showToast({ text: more });
    }

    return changed;
  } catch (error) {
    putItem(item);
    return toldOrFields(error);
  }
}

// The same change for several items, with a way back. Null when it is done.
export async function changeItems(items: readonly Item[], changes: ChangesOfAll): Promise<ApiError | null> {
  const before = keepEach(items, changes);
  const problem = await sendEach(items, changeEach(items, changes));
  if (problem === null) {
    showToast({
      text: texts().changedMany(items.length),
      isDone: true,
      action: {
        name: texts().undo,
        run: () => {
          hideToast();
          void sendEach(getState().items, before);
        },
      },
    });
  }

  return problem;
}

async function sendEach(items: readonly Item[], changes: OneOfSeveral[]): Promise<ApiError | null> {
  const byId = new Map(changes.map((change) => [change.id, change]));
  const those = items.filter(({ id }) => byId.has(id));
  putItems(those.map((item) => preview(item, byId.get(item.id) ?? {}, item.picture)));
  try {
    putItems(await api.changeItems(changes));
    keepCollection();
    return null;
  } catch (error) {
    putItems(those);
    return toldOrFields(error);
  }
}

// What a form shows beside its fields when the service refuses it. Any other problem is told at once.
function toldOrFields(error: unknown): ApiError {
  if (!(error instanceof ApiError) || error.isConnection) {
    tellProblem(error);
  }

  return error as ApiError;
}

const merge = (values: Item['copy'], change: Record<string, FieldValue | null> | undefined): Item['copy'] =>
  Object.fromEntries(Object.entries({ ...values, ...change }).filter((entry): entry is [string, FieldValue] => entry[1] !== null && entry[1] !== ''));

const preview = (item: Item, change: ItemInput, picture: Picture | null): Item => ({
  ...item,
  kind: change.kind ?? item.kind,
  title: change.title ?? item.title,
  picture,
  details: merge(item.details, change.details),
  copy: merge(item.copy, change.copy),
});

// For whoever left a form without saving.
export function tellUnsaved(id: string): void {
  const goOn = () => {
    hideToast();
    navigate(`/items/${id}/edit`);
  };
  showToast({ text: texts().unsaved, action: { name: texts().goOnEditing, run: goOn } });
}

export async function deleteItem(item: Item): Promise<boolean> {
  try {
    await api.deleteItem(item.id);
    dropItem(item.id);
    keepCollection();
    showToast({ text: texts().deleted(item.title), isDone: true });
    return true;
  } catch (error) {
    tellProblem(error);
    return false;
  }
}

const undoOf = (ids: string[], hideAgain: () => void = () => undefined) => ({
  name: texts().undo,
  run: () => {
    hideToast();
    hideAgain();
    Promise.all(ids.map((id) => api.restoreEntry(id)))
      .then((entries) => {
        entries.forEach(putEntry);
      })
      .catch(tellProblem);
  },
});

// Taken out of the queue at once: the next one is there before the service answers.
const without = (entry: Entry, state: 'kept' | 'removed'): Entry => ({ ...entry, state });

export async function keepEntry(entry: Entry, input: ItemInput): Promise<Item | ApiError> {
  putEntry(without(entry, 'kept'));
  try {
    const item = await api.keep(entry.id, input);
    putItem(item);
    keepCollection();
    const { more, hideAgain } = showKindsOf([item]);
    showToast({ text: texts().kept(item.title), more, isDone: true, action: undoOf([entry.id], hideAgain) });
    return item;
  } catch (error) {
    putEntry(entry);
    return toldOrFields(error);
  }
}

export async function keepReady(entries: Entry[]): Promise<void> {
  entries.forEach((entry) => putEntry(without(entry, 'kept')));
  try {
    const items = await api.keepReady(entries.map(({ id }) => id));
    putItems(items);
    keepCollection();
    const { more, hideAgain } = showKindsOf(items);
    showToast({ text: texts().keptMany(items.length), more, isDone: true, action: undoOf(entries.map(({ id }) => id), hideAgain) });
  } catch (error) {
    entries.forEach(putEntry);
    tellProblem(error);
  }
}

export async function removeEntry(entry: Entry): Promise<void> {
  putEntry(without(entry, 'removed'));
  try {
    await api.removeEntry(entry.id);
    showToast({ text: texts().removed, isDone: true, action: undoOf([entry.id]) });
  } catch (error) {
    putEntry(entry);
    tellProblem(error);
  }
}

export const chooseVersion = (entry: Entry, query: string) => changeEntry(() => api.chooseVersion(entry.id, query));
export const searchAgain = (entry: Entry, kind: Kind | null) => changeEntry(() => api.searchAgain(entry.id, kind));
export const resumeQueue = () => api.resume().catch(tellProblem);

async function changeEntry(ask: () => Promise<Entry>): Promise<void> {
  try {
    putEntry(await ask());
  } catch (error) {
    tellProblem(error);
  }
}

export async function addItem(input: ItemInput): Promise<Item | ApiError> {
  try {
    const item = await api.addItem(input);
    putItem(item);
    keepCollection();
    showToast({ text: texts().kept(item.title), more: showKindsOf([item]).more, isDone: true });
    return item;
  } catch (error) {
    return toldOrFields(error);
  }
}

export async function addPicture(file: Blob): Promise<Picture | null> {
  try {
    return await api.addPicture(file);
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      showToast({ text: texts().notAPicture, isProblem: true });
      return null;
    }

    tellProblem(error);
    return null;
  }
}

// Whether it was done. What stands in a place comes with the news of the service.
async function changePlaces(change: () => Promise<string[]>): Promise<boolean> {
  try {
    setState({ places: await change() });
    return true;
  } catch (error) {
    tellProblem(error);
    return false;
  }
}

export const addPlace = (name: string): Promise<boolean> => changePlaces(() => api.addPlace(name));

const undoPlace = (change: () => Promise<string[]>) => ({
  name: texts().undo,
  run: () => {
    hideToast();
    void changePlaces(change);
  },
});

export async function renamePlace({ name, count }: Place, by: string): Promise<boolean> {
  const isDone = await changePlaces(() => api.replacePlace(name, by));
  if (isDone) {
    showToast({ text: texts().placeRenamed(by, count), isDone: true, action: undoPlace(() => api.replacePlace(by, name)) });
  }

  return isDone;
}

// By another place, or by none. Only what nothing stood in can be taken back.
export async function replacePlace({ name, count }: Place, by: string | null): Promise<void> {
  if (await changePlaces(() => api.replacePlace(name, by))) {
    showToast({ text: count > 0 && by !== null ? texts().movedTo(count, by) : texts().deleted(name), isDone: true, ...(count === 0 && by === null && { action: undoPlace(() => api.addPlace(name)) }) });
  }
}

// What the collection and the queue already have of a code.
export function findKnown(text: string): { item: Item | undefined; queuedId: string | undefined } {
  const barcode = readBarcode(text);
  const isSame = (entry: { text: string; barcode?: string | null }) =>
    barcode === null ? entry.text.toLowerCase() === text.trim().toLowerCase() : (entry.barcode ?? readBarcode(entry.text)) === barcode;
  const { items, entries, outbox } = getState();
  return { item: barcode === null ? undefined : items.find((item) => item.barcode === barcode), queuedId: (entries.find(isSame) ?? outbox.find(isSame))?.id };
}
