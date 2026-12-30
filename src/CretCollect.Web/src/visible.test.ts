import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Item, Kind } from './api.ts';
import { canHide, visibleOf } from './visible.ts';

const things = (...kinds: Kind[]): Item[] => kinds.map((kind, index) => ({ id: String(index), kind, title: 'Sky Harbour', barcode: null, picture: null, details: {}, copy: {}, addedAt: '', changedAt: '' }));
const kindsOf = (items: readonly Item[]) => items.map(({ kind }) => kind);

test('what is off is left out, and without anything off it is the same list', () => {
  const items = things('game', 'film', 'game', 'book');
  assert.deepEqual(kindsOf(visibleOf(items, ['film'])), ['game', 'game', 'book']);
  assert.equal(visibleOf(items, []), items);
});

test('when all there is happens to be off, it stays in sight', () => {
  const items = things('film', 'film');
  assert.equal(visibleOf(items, ['film', 'music']), items);
  assert.deepEqual(visibleOf([], ['film']), []);
});

test('the last kind with something in it stays on, and an empty one may always go off', () => {
  const items = things('game', 'film');
  assert.equal(canHide('film', items, []), true);
  assert.equal(canHide('game', items, ['film']), false);
  assert.equal(canHide('book', items, ['film']), true);
  assert.equal(canHide('game', [], []), true);
});
