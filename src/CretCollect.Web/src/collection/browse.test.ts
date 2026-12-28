import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FieldValues, Item, Kind } from '../api.ts';
import { browse, optionsOf, sortItems, sortTitleOf } from './browse.ts';

let number = 0;
const item = (title: string, kind: Kind = 'game', details: FieldValues = {}, copy: FieldValues = {}): Item => {
  number += 1;
  return { id: String(number), kind, title, barcode: null, picture: null, details, copy, addedAt: new Date(number * 1000).toISOString(), changedAt: '' };
};

const items = [
  item('Sky Harbour', 'game', { platform: 'PlayStation 2', genre: ['Adventure'], releaseDate: '2003-05-02' }, { location: 'Attic', rating: 4 }),
  item('The Lamp at Grey Point', 'book', { author: ['Alex Example'], releaseDate: '1958' }, { location: 'Study' }),
  item('Fjord Riders 98', 'game', { platform: 'PlayStation', genre: ['Sports', 'Adventure'] }, { rating: 5 }),
  item('Café Meridian', 'music', { artist: 'Velvet Meridian' }),
];
const titles = (found: Item[]) => found.map(({ title }) => title);
const everything = { query: '', kind: null, filters: {} };

test('searching ignores accents and capitals, and looks in every field', () => {
  assert.deepEqual(titles(browse(items, { ...everything, query: 'cafe' })), ['Café Meridian']);
  assert.deepEqual(titles(browse(items, { ...everything, query: 'EXAMPLE grey' })), ['The Lamp at Grey Point']);
  assert.deepEqual(titles(browse(items, { ...everything, query: 'attic' })), ['Sky Harbour']);
  assert.deepEqual(titles(browse(items, { ...everything, query: 'nothing' })), []);
});

test('filters add up between fields, and widen within one', () => {
  assert.deepEqual(titles(browse(items, { ...everything, kind: 'game', filters: { genre: ['Adventure'] } })), ['Sky Harbour', 'Fjord Riders 98']);
  assert.deepEqual(titles(browse(items, { ...everything, filters: { platform: ['PlayStation', 'PlayStation 2'], location: ['Attic'] } })), ['Sky Harbour']);
  assert.deepEqual(titles(browse(items, { ...everything, kind: 'music', filters: { platform: [] } })), ['Café Meridian']);
});

test('titles are sorted without their article, and numbers by their size', () => {
  const list = [item('Deep Signal 10'), item('The Lamp'), item('Deep Signal 9'), item('Het Lint'), item('Anchor')];
  assert.deepEqual(titles(sortItems(list, 'title', 'en')), ['Anchor', 'Deep Signal 9', 'Deep Signal 10', 'The Lamp', 'Het Lint']);
  assert.equal(sortTitleOf('A'), 'A');
});

test('what is not known goes last', () => {
  assert.deepEqual(titles(sortItems(items, 'released', 'en')), ['Sky Harbour', 'The Lamp at Grey Point', 'Café Meridian', 'Fjord Riders 98']);
  assert.deepEqual(titles(sortItems(items, 'rating', 'en')), ['Fjord Riders 98', 'Sky Harbour', 'Café Meridian', 'The Lamp at Grey Point']);
  assert.deepEqual(titles(sortItems(items, 'added', 'en')).at(0), 'Café Meridian');
});

test('the options of a filter count the items', () => {
  assert.deepEqual(optionsOf(items, 'genre'), [{ value: 'Adventure', count: 2 }, { value: 'Sports', count: 1 }]);
});
