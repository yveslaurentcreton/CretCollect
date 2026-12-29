import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sightings } from './sightings.ts';

// What is taken as scanned, for what is seen every tenth of a second, or slower.
function scan(seen: (string | undefined)[], every = 100): (string | null)[] {
  const sightings = new Sightings();
  return seen.map((code, index) => sightings.see(code, index * every)).filter((code) => code !== null);
}

test('a code counts when two pictures agree', () => {
  assert.deepEqual(scan(['A']), []);
  assert.deepEqual(scan(['A', 'A']), ['A']);
  assert.deepEqual(scan(['A', undefined, 'A']), ['A']);
});

test('a phone that takes long for a picture scans as well, when two in a row agree', () => {
  assert.deepEqual(scan(['A', 'A', 'B', 'B'], 1_200), ['A', 'B']);
  assert.deepEqual(scan(['A', undefined, 'A'], 1_200), []);
});

test('a single misreading is passed over', () => {
  assert.deepEqual(scan(['A', 'A', 'X', 'A', 'A']), ['A']);
});

test('a box that is held counts once', () => {
  assert.deepEqual(scan(Array.from({ length: 60 }, () => 'A')), ['A']);
});

test('the next box counts at once, and the same one after it was away', () => {
  assert.deepEqual(scan(['A', 'A', 'B', 'B']), ['A', 'B']);
  assert.deepEqual(scan(['A', 'A', ...Array.from({ length: 20 }, () => undefined), 'A', 'A']), ['A', 'A']);
});
