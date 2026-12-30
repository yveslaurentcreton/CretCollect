import assert from 'node:assert/strict';
import { test } from 'node:test';
import { columnsOnPhone } from './columnsOnPhone.ts';

test('a few short names share one row on a phone, and more of them get two or three columns', () => {
  assert.equal(columnsOnPhone(['Loose', 'Boxed', 'Complete', 'Sealed']), null);
  assert.equal(columnsOnPhone(['Los', 'Met doos', 'Compleet', 'Geseald']), null);
  assert.equal(columnsOnPhone(['Als nieuw', 'Zeer goed', 'Goed', 'Redelijk', 'Slecht']), 3);
  assert.equal(columnsOnPhone(['Nog te spelen', 'Bezig', 'Uitgespeeld', 'Gestopt']), 2);
});
