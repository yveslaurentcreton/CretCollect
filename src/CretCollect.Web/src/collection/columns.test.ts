import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FieldValues, Item, Kind } from '../api.ts';
import { betweenColumns, columnsThatFit, readColumn, widthOf, widthsOf } from './columns.ts';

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

test('a very wide screen gives its room to the columns once the title has enough', () => {
  assert.deepEqual(widthsOf(['format', 'releaseDate'], phone, false), [widthOf('format', false), widthOf('releaseDate', false)]);
  assert.deepEqual(widthsOf(['format', 'location'], 900, true), [widthOf('format', true), widthOf('location', true)]);

  const [format = 0, location = 0] = widthsOf(['format', 'location'], 3_300, true);
  assert.equal(format - location, widthOf('format', true) - widthOf('location', true));
  assert.equal(3_300 - format - location - 2 * betweenColumns(true), 560);
  assert.deepEqual(widthsOf([], 3_300, true), []);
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
