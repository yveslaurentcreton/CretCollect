import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Entry } from '../api.ts';
import { groupsOf, toLookAt } from './entries.ts';

const entry = (id: string, state: Entry['state']) => ({ id, state }) as Entry;
const queue = [entry('a', 'ready'), entry('b', 'check'), entry('c', 'failed'), entry('d', 'searching'), entry('e', 'check'), entry('f', 'waiting'), entry('g', 'notFound')];
const idsOf = (entries: Entry[]) => entries.map(({ id }) => id).join('');

test('the queue falls apart by what has to happen, and the last one stands first', () => {
  const { busy, check, problem, ready } = groupsOf(queue);
  assert.deepEqual([busy, check, problem, ready].map(idsOf), ['fd', 'eb', 'gc', 'a']);
});

test('what needs a choice comes before what was not found', () => {
  assert.equal(idsOf(toLookAt(queue)), 'ebgc');
});
