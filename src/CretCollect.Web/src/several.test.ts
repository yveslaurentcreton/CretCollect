import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FieldValues, Item, Kind } from './api.ts';
import type { Field } from './fields.ts';
import { changeEach, fieldsOfAll, keepEach, sharedOf } from './several.ts';

const item = (id: string, copy: FieldValues, details: FieldValues = {}, kind: Kind = 'game'): Item => ({ id, kind, title: id, barcode: null, picture: null, details, copy, addedAt: '2026-12-30T10:00:00Z', changedAt: '2026-12-30T10:00:00Z' });

const items = [item('1', { location: 'Attic', rating: 4, tags: ['Gift', 'Rare'] }), item('2', { location: 'Attic', tags: ['Rare'] }), item('3', { location: 'Attic', rating: 4, tags: ['Loan', 'Rare'] })];

test('what all of them have is shown, and what differs is told', () => {
  assert.deepEqual(sharedOf(items, 'copy', 'location'), { value: 'Attic', isMixed: false });
  assert.deepEqual(sharedOf(items, 'copy', 'rating'), { value: undefined, isMixed: true });
  assert.deepEqual(sharedOf(items, 'copy', 'price'), { value: undefined, isMixed: false });
  assert.deepEqual(sharedOf(items, 'copy', 'tags'), { value: ['Rare'], isMixed: true });
  assert.deepEqual(sharedOf([item('1', { tags: ['Gift'] }), item('2', {})], 'copy', 'tags'), { value: undefined, isMixed: true });
});

test('a value goes to all of them, and of a list only what was added or taken away', () => {
  const changed = changeEach(items, { details: { platform: 'Wii' }, copy: { location: 'Study', rating: null, tags: ['New'] } });
  assert.deepEqual(changed, [
    { id: '1', details: { platform: 'Wii' }, copy: { location: 'Study', rating: null, tags: ['Gift', 'New'] } },
    { id: '2', details: { platform: 'Wii' }, copy: { location: 'Study', rating: null, tags: ['New'] } },
    { id: '3', details: { platform: 'Wii' }, copy: { location: 'Study', rating: null, tags: ['Loan', 'New'] } },
  ]);
  assert.deepEqual(changeEach(items, { details: {}, copy: { tags: null } }).map(({ copy }) => copy?.tags), [['Gift'], null, ['Loan']]);
  assert.deepEqual(changeEach(items, { details: {}, copy: { tags: ['Rare', 'Gift'] } }).map(({ copy }) => copy?.tags), [['Gift', 'Rare'], ['Rare', 'Gift'], ['Loan', 'Rare', 'Gift']]);
});

test('taking it back gives each its own value again', () => {
  const changes = { details: { platform: 'Wii' }, copy: { rating: 5, tags: ['New'] } };
  assert.deepEqual(keepEach(items, changes), [
    { id: '1', details: { platform: null }, copy: { rating: 4, tags: ['Gift', 'Rare'] } },
    { id: '2', details: { platform: null }, copy: { rating: null, tags: ['Rare'] } },
    { id: '3', details: { platform: null }, copy: { rating: 4, tags: ['Loan', 'Rare'] } },
  ]);
});

test('only fields that mean the same for every kind are offered', () => {
  const field = (key: string): Field => ({ key, kinds: [], form: 'text', name: { en: key, nl: key } });
  const [place, played, read] = [field('location'), field('progress'), field('progress')];
  const fieldsOf = (kind: Kind) => (kind === 'book' ? [read, place] : [played, place]);
  assert.deepEqual(fieldsOfAll(items, fieldsOf), [played, place]);
  assert.deepEqual(fieldsOfAll([...items, item('4', {}, {}, 'book')], fieldsOf), [place]);
  assert.deepEqual(fieldsOfAll([], fieldsOf), []);
});
