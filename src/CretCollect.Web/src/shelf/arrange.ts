import type { Item } from '../api.ts';
import { sortItems, sortTitleOf } from '../collection/browse.ts';
import { toneOf } from '../colors.ts';

// Which box stands on which board.

export type ShelfOrder = 'format' | 'title' | 'color';

// What stands together, such as the games of one platform. Without a name when everything does.
export interface Group {
  name: string;
  items: Item[];
}

export interface Part {
  name: string;
  // Of the whole group. Null when the group began on a board before this one.
  count: number | null;
  items: Item[];
}

export type Board = Part[];

// White boxes first, then around the circle of colours from red, and what is grey or black last.
function placeInColors(item: Item): number {
  const { lightness, chroma, hue } = item.picture?.edge === undefined ? { lightness: 0, chroma: 0, hue: 0 } : toneOf(item.picture.edge);
  if (chroma < 0.03) {
    return lightness > 0.7 ? -lightness : 1_000 - lightness;
  }

  // In steps, so that a light and a dark red do not stand among the other reds at random.
  return Math.floor(((hue + 345) % 360) / 20) * 2 + (1 - lightness);
}

const sortByColor = (items: readonly Item[]): Item[] => {
  const places = new Map(items.map((item) => [item, placeInColors(item)]));
  return items.toSorted((left, right) => (places.get(left) ?? 0) - (places.get(right) ?? 0));
};

// "groupOf" gives the name of the group of an item, and its place among the others.
export function groupsOf(items: readonly Item[], order: ShelfOrder, language: string, groupOf: (item: Item) => { name: string; place: number }): Group[] {
  if (items.length === 0) {
    return [];
  }

  const byTitle = sortItems(items, 'title', language);
  if (order !== 'format') {
    return [{ name: '', items: order === 'title' ? byTitle : sortByColor(byTitle) }];
  }

  const groups = new Map<string, Group & { place: number }>();
  for (const item of byTitle) {
    const { name, place } = groupOf(item);
    const group = groups.get(name) ?? { name, place, items: [] };
    group.items.push(item);
    groups.set(name, group);
  }

  return [...groups.values()].sort((left, right) => left.place - right.place || left.name.localeCompare(right.name, language)).map(({ name, items: members }) => ({ name, items: members }));
}

// The letters that a board goes from and to, for what stands by title.
export function lettersOf(items: readonly Item[]): string {
  const [first = '', last = ''] = [items[0], items.at(-1)].map((item) => sortTitleOf(item?.title ?? '').slice(0, 1).toUpperCase());
  return first === last ? first : `${first} – ${last}`;
}

// Between two groups on one board.
const apart = 22;

// Fewer than this do not begin a group at the end of a board.
const fewest = 3;

// Fills one board after the other. A group stays together when a board can hold it. A larger one begins where the one before
// it ended, and goes on for as many boards as it needs.
export function fillBoards(groups: readonly Group[], width: number, widthOf: (item: Item) => number, widthOfName: (name: string) => number): Board[] {
  const boards: Board[] = [];
  let board: Board = [];
  let room = 0;
  const begin = () => {
    board = [];
    boards.push(board);
    room = width;
  };
  for (const { name, items } of groups) {
    const nameWidth = widthOfName(name);
    const widthOfAll = (some: readonly Item[]) => Math.max(nameWidth, some.reduce((sum, item) => sum + widthOf(item), 0));
    const whole = widthOfAll(items);
    if (boards.length === 0 || (whole > width ? widthOfAll(items.slice(0, fewest)) : whole) + apart > room) {
      begin();
    } else {
      room -= apart;
    }

    let part: Part = { name, count: items.length, items: [] };
    let filled = 0;
    board.push(part);
    for (const item of items) {
      const taken = widthOf(item);
      if (filled + taken > room && part.items.length > 0) {
        begin();
        part = { name, count: null, items: [] };
        filled = 0;
        board.push(part);
      }

      part.items.push(item);
      filled += taken;
    }

    room -= Math.max(nameWidth, filled);
  }

  return boards;
}
