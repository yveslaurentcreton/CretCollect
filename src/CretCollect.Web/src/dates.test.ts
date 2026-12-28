import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readDate, showDate } from './dates.ts';

test('a date is read in the ways people write it', () => {
  assert.equal(readDate('2003'), '2003');
  assert.equal(readDate('5/2003'), '2003-05');
  assert.equal(readDate('2-5-2003'), '2003-05-02');
  assert.equal(readDate('02.05.2003'), '2003-05-02');
  assert.equal(readDate('2003-5-2'), '2003-05-02');
  assert.equal(readDate(' 2003-05 '), '2003-05');
});

test('what is no date is refused', () => {
  for (const text of ['', 'May 2003', '31/2/2003', '13/2003', '2/5/03', '1/2/3/2003']) {
    assert.equal(readDate(text), null, text);
  }
});

test('a date is shown as far as it is known', () => {
  assert.equal(showDate('2003', 'en'), '2003');
  assert.equal(showDate('2003-05', 'en'), 'May 2003');
  assert.equal(showDate('2003-05-02', 'nl'), '2 mei 2003');
});
