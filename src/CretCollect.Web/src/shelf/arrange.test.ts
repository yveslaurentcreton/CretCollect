import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { FieldValues, Item, Kind } from '../api.ts';
import { contrastOf } from '../colors.ts';
import { fillBoards, groupsOf, lettersOf, type Board, type Group } from './arrange.ts';
import { boxOf } from './boxes.ts';

const item = (title: string, details: FieldValues = {}, edge?: string, kind: Kind = 'game'): Item => ({
  id: title,
  kind,
  title,
  barcode: null,
  picture: edge === undefined ? null : { id: title, width: 78, height: 100, color: edge, edge },
  details,
  copy: {},
  addedAt: '',
  changedAt: '',
});
const titles = (items: Item[]) => items.map(({ title }) => title);
const platforms = ['PlayStation', 'PlayStation 2', 'Wii'];
const byPlatform = ({ details }: Item) => ({ name: String(details.platform), place: platforms.indexOf(String(details.platform)) });

test('games stand by platform in the order of the platforms, and by title within one', () => {
  const items = [item('Tumble Town', { platform: 'Wii' }), item('The Lamp', { platform: 'PlayStation' }), item('Fjord Riders', { platform: 'PlayStation' })];
  const groups = groupsOf(items, 'format', 'en', byPlatform);
  assert.deepEqual(groups.map(({ name, items: members }) => [name, titles(members)]), [['PlayStation', ['Fjord Riders', 'The Lamp']], ['Wii', ['Tumble Town']]]);
  assert.deepEqual(groupsOf([], 'title', 'en', byPlatform), []);
});

test('by colour, white comes first, then the hues from red to purple, and black last', () => {
  const items = [item('black', {}, '#101012'), item('blue', {}, '#1f5fae'), item('white', {}, '#fafafa'), item('green', {}, '#2f8f3a'), item('red', {}, '#c71a12'), item('without a cover')];
  const [group] = groupsOf(items, 'color', 'en', byPlatform);
  assert.deepEqual(titles(group?.items ?? []), ['white', 'red', 'green', 'blue', 'black', 'without a cover']);
});

test('a board says from which letter to which it goes, without the articles', () => {
  assert.equal(lettersOf([item('The Anchor'), item('Bell'), item('Een Dag')]), 'A – D');
  assert.equal(lettersOf([item('Anchor'), item('Atlas')]), 'A');
});

const many = (name: string, count: number): Group => ({ name, items: Array.from({ length: count }, (_, index) => item(`${name} ${index}`)) });
const shown = (boards: Board[]) => boards.map((board) => board.map(({ name, count, items }) => `${name} ${count ?? 'more'}: ${items.length}`));

test('a group stays together, and one that no board can hold begins where the one before it ended', () => {
  const boards = fillBoards([many('A', 3), many('B', 4), many('C', 14), many('D', 5), many('E', 8)], 100, () => 10, () => 15);
  assert.deepEqual(shown(boards), [['A 3: 3', 'B 4: 4'], ['C 14: 10'], ['C more: 4'], ['D 5: 5'], ['E 8: 8']]);
  assert.deepEqual(shown(fillBoards([many('A', 3), many('B', 12)], 100, () => 10, () => 15)), [['A 3: 3', 'B 12: 4'], ['B more: 8']]);
  assert.deepEqual(shown(fillBoards([many('A', 5), many('B', 12)], 100, () => 10, () => 15)), [['A 5: 5'], ['B 12: 10'], ['B more: 2']]);
});

test('a name takes its room as well, and what is wider than a board still gets one', () => {
  assert.deepEqual(shown(fillBoards([many('A', 1), many('B', 1)], 100, () => 10, () => 60)), [['A 1: 1'], ['B 1: 1']]);
  assert.deepEqual(shown(fillBoards([many('A', 2)], 100, () => 400, () => 10)), [['A 2: 1'], ['A more: 1']]);
});

test('boxes have the size of the real ones: a book by its pages, a season by its discs', () => {
  assert.equal(boxOf(item('a', { platform: 'playstation 2' })).height, 190);
  assert.equal(boxOf(item('a', { platform: 'Neo Geo Pocket Color' })).cap?.name, 'NGPC');
  assert.equal(boxOf(item('a', { platform: 'Atari 2600' })).cap?.name, 'A260');
  assert.equal(Math.round(boxOf(item('a', { binding: 'Paperback', pages: 312 }, undefined, 'book')).depth), 20);
  assert.equal(boxOf(item('a', { medium: 'DVD', discs: 4 }, undefined, 'film')).depth, 22);
  assert.equal(boxOf(item('a', {}, undefined, 'other')).cap, null);
});

test('the mark of every platform and format can be read', () => {
  const { details } = JSON.parse(readFileSync(new URL('../../../CretCollect.Api/Collection/fields.json', import.meta.url), 'utf8')) as { details: { key: string; suggestions?: string[] }[] };
  const formats = details.filter(({ key }) => key === 'platform' || key === 'medium').flatMap(({ suggestions }) => suggestions ?? []);
  assert.ok(formats.length > 60);
  for (const format of formats) {
    const { cap } = boxOf(item('a', { platform: format }));
    assert.ok(cap === null || contrastOf(cap.ground, cap.ink) >= 4.5, `${format}: ${cap && contrastOf(cap.ground, cap.ink).toFixed(2)}`);
  }
});
