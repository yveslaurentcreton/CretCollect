import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FieldValues, Item } from './api.ts';
import { findPlace, fullest, placesOf } from './places.ts';

const holding = (copies: FieldValues[]): Item[] => copies.map((copy, index) => ({ id: String(index), kind: 'game', title: 'Sky Harbour', barcode: null, picture: null, details: {}, copy, addedAt: '', changedAt: '' }));

const items = holding([{ location: 'Study' }, { location: 'Living room' }, { rating: 4 }, { location: 'Study' }, { location: 'Attic, box 10' }]);
const places = placesOf(['Study', 'Attic, box 10', 'Attic, box 2'], items, 'en');

test('what an item has is a place as well, and numbers stand in their order', () => {
  assert.deepEqual(places, [
    { name: 'Attic, box 2', count: 0 },
    { name: 'Attic, box 10', count: 1 },
    { name: 'Living room', count: 1 },
    { name: 'Study', count: 2 },
  ]);
});

test('a place is found however it is written', () => {
  assert.equal(findPlace(places, ' living ROOM ')?.name, 'Living room');
  assert.equal(findPlace(places, 'Attic'), undefined);
  assert.equal(findPlace([{ name: 'attic', count: 0 }, { name: 'Attic', count: 1 }], 'Attic')?.count, 1);
});

test('when only some are shown, those are the fullest, and they keep their order', () => {
  assert.deepEqual(fullest(places, 2).map(({ name }) => name), ['Attic, box 10', 'Study']);
  assert.equal(fullest(places, 9).length, 4);
});
