// A collection of things that do not exist, for the tests and the pictures in the documentation. The barcodes start
// with 952, which GS1 reserves for examples, and those of the books with 979-9, which belongs to no country.
import { withCheckDigit } from './barcode.mjs';

const product = (number) => withCheckDigit(`95200001${String(number).padStart(4, '0')}`);
const book = (number) => withCheckDigit(`97990001${String(number).padStart(4, '0')}`);

const game = (number, title, platform, rest = {}) => ({
  type: 'game',
  barcode: product(number),
  title,
  maker: rest.publisher ?? 'Contoso Games',
  code: rest.code ?? null,
  attributes: {
    platform,
    region: 'PAL',
    edition: 'Standard',
    boxLanguage: 'English',
    ageRating: 'PEGI 7',
    genre: 'Adventure',
    developer: 'Studio Fabrikam',
    publisher: 'Contoso Games',
    releaseDate: '2003-05-02',
    ...rest.attributes,
  },
  ...rest.more,
});

const film = (number, title, medium, attributes, more = {}) => ({
  type: 'film',
  barcode: product(number),
  title,
  maker: 'Northwind Pictures',
  code: null,
  attributes: {
    medium,
    edition: 'Standard',
    genre: 'Drama',
    director: 'Alex Example',
    actors: 'Robin Sample, Alex Example',
    studio: 'Northwind Pictures',
    audioLanguages: 'English, French',
    subtitles: 'Dutch, French, English',
    ...attributes,
  },
  ...more,
});

const album = (number, title, artist, medium, attributes, more = {}) => ({
  type: 'music',
  barcode: product(number),
  title,
  maker: 'Fabrikam Records',
  code: `FAB ${number}`,
  attributes: { artist, medium, edition: 'Standard', label: 'Fabrikam Records', genre: 'Indie', discs: 1, ...attributes },
  ...more,
});

const novel = (number, title, author, attributes, more = {}) => ({
  type: 'book',
  barcode: book(number),
  title,
  maker: 'Northwind Press',
  code: null,
  attributes: { author, binding: 'Paperback', language: 'English', edition: 'First edition', publisher: 'Northwind Press', genre: 'Fiction', ...attributes },
  ...more,
});

export const catalogue = [
  game(101, 'Sky Harbour', 'PlayStation 2', {
    code: 'SLES-99001',
    more: {
      cover: 'sky-harbour',
      otherCovers: [{ cover: 'sky-harbour-platinum', match: 'different', seen: 'Silver frame with the word Platinum' }],
      disputes: { releaseDate: ['2003-06-01'] },
    },
  }),
  game(102, 'Night Ferry Express', 'GameCube', { attributes: { genre: 'Puzzle', releaseDate: '2004-10-15' }, more: { cover: 'night-ferry-express' } }),
  game(103, 'Copper Valley Rally', 'Nintendo 64', {
    attributes: { genre: 'Racing', releaseDate: '1998-11', ageRating: null },
    more: { cover: 'copper-valley-rally' },
  }),
  game(104, 'Moss & Ember', 'Nintendo Switch', {
    attributes: { genre: 'Role-playing', releaseDate: '2024-09-20', boxLanguage: 'Several languages' },
    more: { cover: 'moss-and-ember' },
  }),
  game(105, 'Orbit Janitor', 'SNES', { attributes: { genre: 'Platform', releaseDate: '1994', ageRating: null }, more: { cover: 'orbit-janitor' } }),
  game(106, 'Fjord Riders 98', 'PlayStation', {
    code: 'SLES-99106',
    attributes: { genre: 'Sports', releaseDate: '1998-02-13', ageRating: 'ELSPA 3+' },
    more: {
      cover: 'fjord-riders',
      versions: [
        { name: 'English', code: 'SLES-99106', boxLanguage: 'English' },
        { name: 'French', code: 'SLES-99107', boxLanguage: 'French', cover: 'fjord-riders-french' },
        { name: 'German', code: 'SLES-99108', boxLanguage: 'German' },
      ],
    },
  }),
  game(107, 'Lantern Tactics', 'Nintendo DS', {
    attributes: { genre: 'Strategy', releaseDate: '2007-03-23' },
    more: {
      cover: 'lantern-tactics',
      coverMatch: 'unclear',
      coverSeen: 'Box without a rating label',
      otherCovers: [{ cover: 'lantern-tactics-gold', match: 'unclear', seen: 'Gold frame, no rating label' }],
      disputes: { edition: ['Gold Edition'] },
    },
  }),
  game(108, 'Deep Signal Nine', 'Xbox 360', { attributes: { genre: 'Shooter', ageRating: 'PEGI 16', releaseDate: '2009-11-06' }, more: { cover: 'deep-signal-nine' } }),
  game(109, 'Tumble Town Deluxe', 'Wii', { attributes: { genre: 'Party', ageRating: 'PEGI 3', releaseDate: '2010-04-30' }, more: { cover: 'tumble-town' } }),
  game(110, 'Paper Kingdom Zero', 'Game Boy Advance', { attributes: { genre: 'Role-playing', releaseDate: '2002-08' }, more: { cover: 'paper-kingdom' } }),
  film(201, "The Mapmaker's Tide", 'DVD', { runtime: 112, discs: 1, regionCode: '2', releaseDate: '2006-03-08', firstReleased: '2005' }, { cover: 'mapmakers-tide' }),
  film(202, 'Nine Quiet Winters', 'Blu-ray', { runtime: 134, discs: 1, regionCode: 'B', releaseDate: '2014-11-19', firstReleased: '2014' }, { cover: 'nine-quiet-winters' }),
  film(203, 'The Umbrella Thieves', '4K Ultra HD', { genre: 'Comedy', runtime: 98, discs: 2, regionCode: 'Region free', releaseDate: '2022-05', firstReleased: '2021' }, { cover: 'umbrella-thieves' }),
  film(204, 'Station Northwind', 'DVD', { season: '1', runtime: 410, discs: 4, regionCode: '2', genre: 'Crime', releaseDate: '2011-09-14', firstReleased: '2010' }, { cover: 'station-northwind' }),
  album(301, 'Harbour Lamps', 'Robin Sample', 'CD', { tracks: 11, runtime: 43, releaseDate: '1997-06-16', firstReleased: '1997' }, { cover: 'harbour-lamps' }),
  album(302, 'Slow Machinery', 'The Night Trams', 'LP', { tracks: 8, runtime: 39, genre: 'Electronic', releaseDate: '1981', firstReleased: '1981' }, { cover: 'slow-machinery' }),
  album(303, 'Paper Birds in Major', 'Alex Example Trio', 'CD', { tracks: 9, runtime: 51, genre: 'Jazz', releaseDate: '2008-02', firstReleased: '2008' }, { cover: 'paper-birds' }),
  album(304, 'Blue Hour Broadcast', 'Velvet Meridian', 'LP', { tracks: 10, runtime: 46, genre: 'Rock', releaseDate: '2019-10-04', firstReleased: '2019' }, { cover: 'blue-hour-broadcast' }),
  novel(401, 'The Lamp at Grey Point', 'Alex Example', { pages: 312, releaseDate: '2012-04', firstReleased: '1958' }, { cover: 'lamp-at-grey-point' }),
  novel(402, 'A Field Guide to Quiet Clouds', 'Robin Sample', { binding: 'Hardcover', genre: 'Nature', pages: 224, releaseDate: '2017-09-12' }, { cover: 'quiet-clouds' }),
  novel(403, 'The Salt Ledger', 'Alex Example', { series: 'The Ledger Cycle', volume: '1', genre: 'Fantasy', pages: 488, releaseDate: '2020-02-06' }, { cover: 'salt-ledger' }),
  novel(404, 'Small Engines, Large Rivers', 'Robin Sample', { genre: 'Travel', pages: 276, releaseDate: '2003' }, { cover: 'small-engines' }),
  novel(405, 'The Glasshouse Orchard', 'Alex Example, Robin Sample', { binding: 'Hardcover', pages: 356, releaseDate: '2023-05-18' }, { cover: 'glasshouse-orchard' }),
  {
    type: 'general',
    barcode: product(501),
    title: 'Contoso Controller Pro',
    maker: 'Contoso',
    code: 'CTRL-9',
    attributes: { connection: 'Wireless', color: 'Black' },
    cover: 'controller',
    coverMatch: null,
  },
];

export const find = (title) => catalogue.find((entry) => entry.title === title);

// More games, to fill a shelf in a photo. Only their spines are seen, so two colours are enough for their covers.
export const fillers = {
  PlayStation: { 'Tin Rocket Diary': ['#e9e4d8', '#a3271c'], 'Kettle and Crown': ['#23395b', '#e8e4da'], 'Moth Parade': ['#15151a', '#d9b44a'], 'The Button Thief': ['#a8321f', '#f5e9d0'], 'Wool and Thunder': ['#e2dccb', '#3a5a40'], 'Snowglobe Saga': ['#5b8fb0', '#ffffff'] },
  'PlayStation 2': { 'Amber Circuit': ['#d99a2b', '#241703'], 'Quiet Kite Club': ['#f2f0ea', '#1f6f78'], 'Marmalade Engine': ['#c9531f', '#fff1dc'], 'Cardboard Comet': ['#1c2541', '#f0c84b'], 'Dune Librarian': ['#b98d5a', '#2a1a0c'], 'Otter Express': ['#255957', '#eef4ed'], 'Rainy Day Racers': ['#7c98a8', '#111820'], 'Violet Turbine': ['#4b2e63', '#f0d7ff'], 'Salt Road Story': ['#efe9dd', '#7a1f2b'] },
  'PlayStation 3': { 'Glass Canyon': ['#2b4c7e', '#dfe9f5'], 'Seven Small Suns': ['#e8b23a', '#3b1d06'], 'The Quiet Reactor': ['#17181c', '#89d185'], 'Copper Owl': ['#7a3b1d', '#f7d9b0'], 'Harvest of Wires': ['#d7dbd2', '#30503a'], 'Midnight Cartographers': ['#0f1a2b', '#a9c7ff'], 'Stone Soup Arena': ['#8c8a80', '#1a1a17'], 'Penguin Postmaster': ['#f5f5f2', '#1b4f9c'], 'Gravel and Glory': ['#9b2c1c', '#ffe6cf'] },
  'PlayStation 4': { 'Blue Door Detective': ['#1e5aa8', '#ffffff'], 'Pocket Glacier': ['#d6e8ee', '#21506b'], 'Lantern Runner': ['#191511', '#f0a63c'], 'Orchard Patrol': ['#4d7c3a', '#f4f7e6'], 'Clockwork Ferry': ['#6b2737', '#f6dfc4'], 'Far Side Florist': ['#e7b7c0', '#5a1330'], 'Ivory Engines': ['#efeadf', '#6e5328'], 'Astro Gardener': ['#113b3a', '#9fe3c1'], 'Echoes of Ember Bay': ['#c2441d', '#1c0a04'], 'Bicycle Kingdom': ['#f3d34a', '#2b2307'] },
  Wii: { 'Tiny Harbour Master': ['#2f86b8', '#ffffff'], 'Compass Kids': ['#f7f6f1', '#c0392b'], 'Turnip Hotel': ['#7fa650', '#1d2a0e'], 'Paper Lantern Party': ['#e4572e', '#fff3e0'], 'The Last Umbrella': ['#2d2a4a', '#e0dcff'] },
  'Nintendo Switch': { 'Marble Meadow': ['#68a357', '#10210b'], 'Little Lighthouse Diner': ['#f0efe8', '#b23a48'], 'Sunday Submarine': ['#0d5c75', '#d8f3ff'], 'Velvet Volcano': ['#8b1e3f', '#ffd9e2'], 'Cloud Baker': ['#f6d8ae', '#5b3413'], 'Rust and Raindrops': ['#5a3d2b', '#f2d0a4'] },
};
