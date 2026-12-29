import type { Item } from '../api.ts';

// How the real boxes stand on a shelf.

// What a platform or a format prints at the top of its spines.
export interface Cap {
  name: string;
  ground: string;
  ink: string;
}

// In millimetres.
export interface Box {
  height: number;
  depth: number;
  cap: Cap | null;
}

const box = (height: number, depth: number, name?: string, ground = '#2c2c31', ink = '#ffffff'): Box => ({ height, depth, cap: name === undefined ? null : { name, ground, ink } });

// The European boxes, by the platforms and formats that fields.json proposes.
const boxes: Readonly<Record<string, Box>> = {
  playstation: box(125, 10, 'PS', '#d9d9d6', '#111111'),
  'playstation 2': box(190, 14, 'PS2', '#0b0b0d', '#7db4ff'),
  'playstation 3': box(172, 14, 'PS3', '#101012'),
  'playstation 4': box(172, 13, 'PS4', '#0d57ab'),
  'playstation 5': box(172, 13, 'PS5', '#f4f4f2', '#111111'),
  psp: box(177, 15, 'PSP', '#1b1b1e'),
  'ps vita': box(135, 13, 'VITA', '#0b5fb0'),
  xbox: box(190, 14, 'XBOX', '#111311', '#9bd14b'),
  'xbox 360': box(190, 14, '360', '#477f27'),
  'xbox one': box(172, 13, 'ONE', '#107c10'),
  'xbox series x|s': box(172, 13, 'XS', '#111311', '#8fd08f'),
  'nintendo switch': box(170, 10, 'NSW', '#d60f27'),
  'nintendo switch 2': box(170, 11, 'NS2', '#d60f27'),
  wii: box(190, 14, 'Wii', '#fbfbfa', '#5f6368'),
  'wii u': box(190, 14, 'WiiU', '#007aa3'),
  gamecube: box(190, 14, 'GC', '#2b2560'),
  'nintendo 64': box(135, 28, 'N64', '#1d1d1f', '#f5c93a'),
  snes: box(130, 30, 'SNES', '#3b3b43'),
  nes: box(178, 25, 'NES', '#1d1d1f', '#ff8a80'),
  'game boy': box(125, 20, 'GB', '#8b9170', '#141a0c'),
  'game boy color': box(125, 20, 'GBC', '#5b2a86'),
  'game boy advance': box(125, 20, 'GBA', '#33297a'),
  'nintendo ds': box(125, 15, 'DS', '#fafafa', '#222222'),
  'nintendo 3ds': box(125, 12, '3DS', '#ececec', '#b00d23'),
  'master system': box(180, 25, 'SMS', '#fafafa', '#b00d23'),
  'mega drive': box(180, 25, 'MD', '#111111'),
  'mega-cd': box(180, 25, 'MCD', '#111111'),
  saturn: box(180, 20, 'SAT', '#111111'),
  dreamcast: box(125, 14, 'DC', '#1f5fae'),
  dvd: box(190, 14, 'DVD', '#17181c', '#e8e8e8'),
  'blu-ray': box(172, 12, 'BD', '#0a62a8'),
  'blu-ray 3d': box(172, 12, '3D', '#0a62a8'),
  '4k ultra hd': box(172, 13, '4K', '#0c0c0e'),
  'hd dvd': box(172, 13, 'HD', '#8c1d18'),
  umd: box(177, 15, 'UMD', '#1b1b1e'),
  vhs: box(204, 30, 'VHS', '#17181c'),
  laserdisc: box(315, 4),
  cd: box(125, 10, 'CD', '#f1f1ef', '#222222'),
  'cd single': box(125, 7, 'CD', '#f1f1ef', '#222222'),
  sacd: box(125, 10, 'SACD', '#f1f1ef', '#222222'),
  'video cd': box(125, 10, 'VCD', '#f1f1ef', '#222222'),
  'dvd-audio': box(125, 10, 'DVD', '#f1f1ef', '#222222'),
  'blu-ray audio': box(135, 12, 'BD', '#0a62a8'),
  minidisc: box(90, 12, 'MD', '#2c2c31'),
  cassette: box(110, 16, 'MC', '#2c2c31'),
  lp: box(315, 4),
  '12-inch single': box(310, 4),
  '10-inch record': box(255, 4),
  '7-inch single': box(182, 3),
  'board book': box(180, 22),
  hardcover: box(235, 24),
  paperback: box(200, 18),
  'mass-market paperback': box(178, 20),
};

const usual: Readonly<Record<Item['kind'], Box>> = { game: box(190, 16), film: box(190, 14), music: box(125, 10), book: box(205, 20), other: box(160, 26) };

const textOf = (item: Item, key: string): string => String(item.details[key] ?? '');

// What decides the box: the platform of a game, the format of a film or an album, the binding of a book.
export const formatOf = (item: Item): string => textOf(item, 'platform') || textOf(item, 'medium') || textOf(item, 'binding');

const shorten = (name: string): string => (name.length <= 5 ? name : name.split(/[\s-]+/).map((word) => (/^\d/.test(word) ? word : word.slice(0, 1).toUpperCase())).join('').slice(0, 4));

// Two pages are one sheet of a tenth of a millimetre, between two covers.
const depthOfPages = (pages: number): number => 3 + pages * 0.055;

export function boxOf(item: Item): Box {
  const format = formatOf(item);
  const known = boxes[format.toLowerCase()];
  const standard = known ?? { ...usual[item.kind], cap: item.kind === 'game' && format !== '' ? { name: shorten(format), ground: '#2c2c31', ink: '#ffffff' } : null };
  const pages = Number(item.details.pages ?? 0);
  if (item.kind === 'book' && pages > 0) {
    return { ...standard, depth: depthOfPages(pages) };
  }

  // A box with a whole season is thicker.
  const discs = Number(item.details.discs ?? 1);
  return item.kind === 'film' && discs > 2 ? { ...standard, depth: standard.depth + discs * 2 } : standard;
}
