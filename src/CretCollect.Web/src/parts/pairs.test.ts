import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Field, FieldForm } from '../fields.ts';
import { findAlone } from './pairs.ts';

const fields = (...forms: FieldForm[]) => forms.map((form, index) => ({ key: `${index}${form}`, form, kinds: [], name: { en: '', nl: '' } }) satisfies Field);

test('short fields stand two by two, and what is left over takes the whole width', () => {
  const some = fields('choice', 'date', 'price', 'text', 'list', 'text', 'number', 'text');
  assert.deepEqual([...findAlone(some, false)], ['0choice', '3text', '4list', '7text']);
});

test('a place and a rating share a row where there is room for that', () => {
  const some = fields('choice', 'place', 'rating', 'date', 'price');
  assert.deepEqual([...findAlone(some, true)], ['0choice']);
  assert.deepEqual([...findAlone(some, false)], ['0choice', '1place', '2rating']);
});
