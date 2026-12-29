import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FieldValues, Item, Kind } from '../api.ts';
import { columnsThatFit, readColumn } from './columns.ts';

const item = (kind: Kind, details: FieldValues, copy: FieldValues = {}): Item => ({ id: '1', kind, title: 'Sky Harbour', barcode: null, picture: null, details, copy, addedAt: '2026-12-28T10:00:00Z', changedAt: '' });
const game = item('game', { platform: 'PlayStation 2', developer: 'Studio Fabrikam', releaseDate: '2003-05-02', genre: ['Adventure'] }, { location: 'Attic', rating: 4, price: 12.5 });
const album = item('music', { artist: 'Robin Sample', medium: 'CD', releaseDate: '1997' });

// Without the cover and the sides.
const phone = 326;
const computer = 1_200;

test('a phone shows what is wanted most, and an artist or an author before the format', () => {
  assert.deepEqual(columnsThatFit([game], 'game', 'title', phone, false), ['format', 'releaseDate']);
  assert.deepEqual(columnsThatFit([album], 'music', 'title', phone, false), ['maker', 'releaseDate']);
});

test('what it is sorted by is there, also on a phone', () => {
  assert.deepEqual(columnsThatFit([game], 'game', 'location', phone, false), ['format', 'location']);
  assert.deepEqual(columnsThatFit([game], 'game', 'price', phone, false), ['format', 'price']);
  assert.deepEqual(columnsThatFit([game], 'game', 'added', phone, false), ['format', 'releaseDate']);
});

test('a larger screen shows more, and nothing that is empty', () => {
  assert.deepEqual(columnsThatFit([game], 'game', 'title', computer, true), ['format', 'maker', 'genre', 'releaseDate', 'location', 'rating', 'price']);
  assert.deepEqual(columnsThatFit([item('game', {})], 'game', 'title', computer, true), ['added']);
});

test('an ordinary edition is not worth a column', () => {
  assert.deepEqual(readColumn(item('game', { edition: 'Standard' }), 'edition'), []);
  assert.deepEqual(readColumn(item('game', { edition: 'Gold Edition' }), 'edition'), ['Gold Edition']);
});

test('the maker is whoever is known for its kind', () => {
  assert.deepEqual(readColumn(album, 'maker'), ['Robin Sample']);
  assert.deepEqual(readColumn(item('film', { director: ['Alex Example', 'Robin Sample'] }), 'maker'), ['Alex Example', 'Robin Sample']);
  assert.deepEqual(readColumn(item('book', {}), 'maker'), []);
});
