import type { Kind, Picture } from './api';
import type { Changes } from './fields';

// What is changed about an item and not saved yet. Only the changes, so that a change on another device meanwhile is
// not undone.
export interface ItemChanges {
  kind?: Kind;
  title?: string;
  barcode?: string;
  // Null for no picture.
  picture?: Picture | null;
  details: Changes;
  copy: Changes;
}

export const noChanges: ItemChanges = { details: {}, copy: {} };

// By item. They outlive the screen, for whoever went back by mistake.
export const unsaved = new Map<string, ItemChanges>();
