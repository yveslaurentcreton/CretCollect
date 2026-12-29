import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitInto } from './fit.ts';

const frame = 0.78;

test('the usual boxes fill the frame, and lose a few percent at most', () => {
  for (const [name, ratio] of Object.entries({ 'PlayStation 3': 0.87, 'PlayStation 4': 0.8, 'DVD, Wii and Xbox 360': 0.71 })) {
    const { width, height, isWhole } = fitInto(frame, ratio);
    assert.equal(isWhole, false, name);
    assert.ok(Math.min(width, height) === 1 && Math.max(width, height) < 1.06, `${name}: ${width} x ${height}`);
  }
});

test('what has another shape stands in the frame whole, in its own shape', () => {
  for (const [name, ratio] of Object.entries({ 'Nintendo Switch': 0.62, book: 0.64, album: 1, 'Nintendo 64': 1.42 })) {
    const { width, height, isWhole } = fitInto(frame, ratio);
    assert.equal(isWhole, true, name);
    assert.equal(Math.max(width, height), 1, name);
    assert.ok(Math.abs((width * frame) / height - ratio) < 0.001, name);
  }
});

test('the shape of the frame itself fits exactly', () => {
  assert.deepEqual(fitInto(1, 1), { width: 1, height: 1, isWhole: false });
});
