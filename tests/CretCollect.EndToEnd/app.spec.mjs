import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { expect, test as base } from '@playwright/test';
import { drawCamera } from './camera.mjs';
import { portsOf } from './compose.mjs';
import { find } from './sample/catalogue.mjs';
import { photographBarcode } from './sample/film-barcodes.mjs';

// What a browser says when a test takes the connection away, or leaves a page that is still loading the barcode reader.
const isExpected = (text) => /ERR_INTERNET_DISCONNECTED|WebKit encountered an internal error|streaming compile failed: TypeError: Load failed|falling back to ArrayBuffer/.test(text);

// Every test starts with an empty collection, and fails when the browser reports an error or asks another host.
const test = base.extend({
  // For a test that fills in something wrong: the browser reports every refusal of the service as an error.
  isRefused: [false, { option: true }],
  // On the machine itself a browser gives the camera without https.
  baseURL: async ({}, use, { parallelIndex }) => use(`http://localhost:${portsOf(parallelIndex).app}`),
  standIn: async ({}, use, { parallelIndex }) => use((settings) => fetch(`http://127.0.0.1:${portsOf(parallelIndex).standIn}/control`, { method: 'POST', body: JSON.stringify(settings) })),
  page: async ({ page, baseURL, request, standIn, browserName, isRefused }, use) => {
    const problems = [];
    const isFine = (text) => isExpected(text) || (isRefused && /status of 400/.test(text));
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => message.type() === 'error' && !isFine(message.text()) && problems.push(message.text()));
    page.on('request', (sent) => !sent.url().startsWith(baseURL) && !/^(blob|data):/.test(sent.url()) && problems.push(`Asked ${sent.url()}`));
    await standIn({ mode: 'normal', delay: 300 });
    await clear(request);
    await clearPlaces(request);
    if (browserName === 'webkit') {
      await drawCamera(page);
    }

    await use(page);
    expect(problems).toEqual([]);
  },
});

async function clear(request) {
  const { items } = await (await request.get('/api/items')).json();
  const { entries } = await (await request.get('/api/queue')).json();
  await Promise.all([...items.map(({ id }) => request.delete(`/api/items/${id}`)), ...entries.map(({ id }) => request.delete(`/api/queue/${id}`))]);
}

async function clearPlaces(request) {
  const places = await (await request.get('/api/places')).json();
  await Promise.all(places.map((name) => request.post('/api/places/replace', { data: { name } })));
}

const enter = (request, titles, copy = {}) =>
  request.post('/api/queue', { data: { codes: titles.map((title) => ({ id: randomUUID(), text: find(title)?.barcode ?? title, kind: find(title)?.type === 'general' ? null : (find(title)?.type ?? null), copy })) } });

async function keep(request, titles, copy) {
  await enter(request, titles, copy);
  await expect.poll(async () => (await (await request.get('/api/queue')).json()).entries.filter(({ state }) => state === 'ready').length).toBe(titles.length);
  const { entries } = await (await request.get('/api/queue')).json();
  await request.post('/api/queue/keep', { data: { ids: entries.map(({ id }) => id) } });
}

const row = (page, title) => page.locator('.row', { hasText: title });

// A place that is not in the list yet.
async function writePlace(screen, name) {
  await screen.getByRole('group', { name: 'Place' }).getByRole('button', { name: 'New place' }).click();
  await screen.getByRole('textbox', { name: 'New place' }).fill(name);
  await screen.getByRole('textbox', { name: 'New place' }).press('Enter');
  await expect(screen.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
}

async function sortBy(page, name) {
  await page.getByRole('button', { name: /^Sort by/ }).click();
  await page.getByRole('dialog').getByRole('button', { name }).click();
  await expect(page.getByRole('button', { name: `Sort by: ${name}` })).toBeVisible();
}

test('boxes in front of the camera come into the queue one after the other, and are looked up meanwhile', async ({ page, request }) => {
  await keep(request, ['The Salt Ledger'], { location: 'Study' });
  await page.goto('/');
  await page.getByRole('link', { name: 'Scan' }).click();

  const scans = page.locator('.scans');
  await expect(scans).toContainText('Sky Harbour');
  await expect(scans).toContainText('You have this already · Study');
  await expect(scans).toContainText('Harbour Lamps');

  await page.getByRole('link', { name: /^Queue/ }).click();
  await expect(row(page, 'Sky Harbour')).toContainText('PlayStation 2');
  await expect(row(page, 'Harbour Lamps')).toContainText('Robin Sample · CD');
  await expect(page.locator('.row')).toHaveCount(2);
});

test('several versions: the chosen one is looked up and kept', async ({ page, request }) => {
  await enter(request, ['Fjord Riders 98']);
  await page.goto('/queue');
  await expect(row(page, 'Fjord Riders 98')).toContainText('Which version?');
  await row(page, 'Fjord Riders 98').getByRole('link').click();
  await page.getByRole('button', { name: 'French SLES-99107' }).click();

  await expect(page.getByRole('button', { name: 'French SLES-99107' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.facts')).toContainText('SLES-99107');
  await page.getByRole('button', { name: 'Complete', exact: true }).click();
  await page.getByRole('button', { name: 'Add to collection' }).click();

  await expect(page.getByText('Fjord Riders 98 is in your collection')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nothing is waiting' })).toBeVisible();
  const { items } = await (await request.get('/api/items')).json();
  expect(items).toMatchObject([{ title: 'Fjord Riders 98', details: { code: 'SLES-99107', boxLanguage: 'French' }, copy: { completeness: 'complete' } }]);
});

test('what is in doubt is answered with a press, and the next one follows', async ({ page, request }) => {
  await enter(request, ['Lantern Tactics', 'Fjord Riders 98']);
  await page.goto('/queue');
  await expect(row(page, 'Lantern Tactics')).toContainText('Pages disagree · Which cover?');
  await row(page, 'Lantern Tactics').getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Which cover is yours?' })).toBeVisible();
  await page.getByRole('button', { name: /Gold frame/ }).click();
  await page.getByRole('button', { name: 'Gold Edition 1 page' }).click();
  await expect(page.getByRole('heading', { name: 'Which cover is yours?' })).toBeHidden();
  await page.getByRole('button', { name: 'Add to collection' }).click();

  await expect(page.getByRole('heading', { name: 'Fjord Riders 98' })).toBeVisible();
  await expect(page.getByText('Lantern Tactics is in your collection')).toBeVisible();
  const { items } = await (await request.get('/api/items')).json();
  expect(items[0].details.edition).toBe('Gold Edition');
  const cover = await request.get(`/api/pictures/${items[0].picture.id}-s.webp`);
  expect(cover.headers()['content-type']).toBe('image/webp');
});

test('everything that is ready is kept with one press, and that can be undone', async ({ page, request }) => {
  await enter(request, ['Sky Harbour', 'Slow Machinery', 'Lantern Tactics']);
  await page.goto('/queue');
  await page.getByRole('button', { name: 'Add all 2 to the collection' }).click();
  await expect(page.getByText('2 items added to your collection')).toBeVisible();
  await expect(page.locator('.row')).toHaveCount(1);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.row')).toHaveCount(3);
  await page.getByRole('link', { name: 'Collection' }).click();
  await expect(page.getByRole('heading', { name: 'Your collection starts here' })).toBeVisible();
});

test('what is not found can be filled in by hand', async ({ page, request }) => {
  await enter(request, ['Unknown Harbour']);
  await page.goto('/queue');
  await row(page, 'Not found').getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Nothing was found for Unknown Harbour.' })).toBeVisible();
  await page.getByRole('group', { name: 'Kind' }).getByRole('button', { name: 'Game' }).click();
  await page.getByLabel('Platform').fill('play');
  await page.getByRole('button', { name: 'PlayStation 3' }).click();
  await page.getByLabel('Released').fill('5/2009');
  await page.getByLabel('Genre').fill('Puzzle, Party');
  await page.getByRole('button', { name: 'Add to collection' }).click();

  await expect(page.getByText('Unknown Harbour is in your collection')).toBeVisible();
  const { items } = await (await request.get('/api/items')).json();
  expect(items[0]).toMatchObject({ kind: 'game', details: { platform: 'PlayStation 3', releaseDate: '2009-05', genre: ['Puzzle', 'Party'] } });
});

test('codes can be typed and pasted, and a typing error is pointed out', async ({ page }) => {
  await page.goto('/scan');
  await page.getByRole('button', { name: 'Type' }).click();
  await page.getByLabel(/^Barcode/).fill('9520000101016');
  await page.getByRole('button', { name: 'Look up' }).click();
  await expect(page.getByText('This is not a valid barcode. Check the digits.')).toBeVisible();

  await page.getByLabel(/^Barcode/).fill(`${find('Orbit Janitor').barcode}\n${find('Tumble Town Deluxe').barcode}\n\nPaper Kingdom Zero`);
  await page.getByRole('button', { name: 'Look up 3' }).click();
  await page.goto('/queue');
  await expect(row(page, 'Orbit Janitor')).toBeVisible();
  await expect(row(page, 'Tumble Town Deluxe')).toBeVisible();
  await expect(row(page, 'Paper Kingdom Zero')).toContainText('Game Boy Advance');
});

test('without a camera, a photo of a barcode is read, also when it lies askew', async ({ page, context }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined }));
  await page.goto('/scan');
  await expect(page.getByText('This device has no camera.')).toBeVisible();
  for (const [title, turn] of [['Moss & Ember', 93], ['Orbit Janitor', 40]]) {
    const { barcode } = find(title);
    await page.getByLabel('Take a photo of the barcode').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await photographBarcode(context, barcode, turn) });
    await expect(page.locator('.scans')).toContainText(title);
  }
});

test('what is the same for all goes along with everything that is scanned', async ({ page, request }) => {
  await page.goto('/scan');
  await page.getByRole('button', { name: 'Same for all' }).click();
  await writePlace(page, 'Attic');
  await page.getByRole('button', { name: 'Done' }).click();

  // The boxes that were scanned before that come by again.
  await clear(request);
  await expect.poll(async () => (await (await request.get('/api/queue')).json()).entries.map(({ copy }) => copy.location)).toContain('Attic');
});

test('a hand scanner works on any screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your collection starts here' })).toBeVisible();

  // A scanner is known by its speed, and a page that is still starting holds up the keys of a test.
  await expect(async () => {
    await page.keyboard.type(find('Deep Signal Nine').barcode, { delay: 4 });
    await page.keyboard.press('Enter');
    await expect(page.getByText(`${find('Deep Signal Nine').barcode}: In the queue`)).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.getByRole('link', { name: 'Queue' }).click();
  await expect(row(page, 'Deep Signal Nine')).toBeVisible();
});

test('the collection is searched, filtered and sorted', async ({ page, request }) => {
  await keep(request, ['Sky Harbour', 'Night Ferry Express', 'The Lamp at Grey Point', 'Harbour Lamps']);
  await page.goto('/');
  const items = page.getByRole('list', { name: 'Collection' }).getByRole('listitem');
  await expect(items).toHaveCount(4);

  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('searchbox').fill('harb');
  await expect(items).toHaveText([/Harbour Lamps/, /Sky Harbour/]);
  await expect(page.getByRole('button', { name: 'All 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear the search' }).click();
  await sortBy(page, 'Title');
  await expect(items).toHaveText([/Harbour Lamps/, /The Lamp at Grey Point/, /Night Ferry Express/, /Sky Harbour/]);

  await page.getByRole('button', { name: /^Games/ }).click();
  await page.getByRole('button', { name: 'Filter' }).click();
  await page.getByRole('button', { name: 'GameCube 1' }).click();
  await page.getByRole('button', { name: 'Show 1 item' }).click();
  await expect(items).toHaveText([/Night Ferry Express/]);
});

test('covers of every shape get one size, and those of one kind the shape of that kind', async ({ page, request }) => {
  await keep(request, ['Sky Harbour', 'Orbit Janitor', 'Moss & Ember', 'The Umbrella Thieves', 'Harbour Lamps', 'The Salt Ledger']);
  await page.goto('/');
  const covers = page.locator('.covers .cover');
  await expect(covers).toHaveCount(6);
  const sizes = () => covers.evaluateAll((all) => [...new Set(all.map((cover) => cover.getBoundingClientRect()).map(({ width, height }) => `${Math.round(width)} x ${Math.round(height)}`))]);
  await expect.poll(sizes).toHaveLength(1);
  const rows = () => covers.evaluateAll((all) => new Set(all.map((cover) => Math.round(cover.getBoundingClientRect().top))).size);
  expect(await rows()).toBe(2);
  await page.getByRole('button', { name: '3 across' }).click();
  await page.getByRole('button', { name: '4 across' }).click();
  await expect(page.getByRole('button', { name: '6 across' })).toBeVisible();
  expect(await rows()).toBe(1);

  await page.getByRole('button', { name: /^Music/ }).click();
  await expect(covers).toHaveCount(1);
  await expect.poll(async () => new Set((await sizes()).join().split(' x ')).size).toBe(1);
});

test('the list is a table with what fits, and the name of a column sorts by it', async ({ page, request }) => {
  await keep(request, ['Night Ferry Express', 'Sky Harbour', 'Moss & Ember', 'The Salt Ledger']);
  await page.goto('/');
  await page.getByRole('button', { name: 'List' }).click();
  const lines = page.getByRole('table', { name: 'Collection' }).locator('.line');
  await expect(page.getByRole('columnheader')).toHaveText(['Cover', 'Title', 'Platform', 'Year']);
  await expect(lines).toHaveCount(4);
  await expect(lines.filter({ hasText: 'Sky Harbour' })).toHaveText('Sky HarbourPS22003');

  await page.getByRole('button', { name: 'Year' }).click();
  await expect(page.getByRole('columnheader', { name: 'Year' })).toHaveAttribute('aria-sort', 'descending');
  await expect(lines).toHaveText([/Moss & Ember/, /The Salt Ledger/, /Night Ferry Express/, /Sky Harbour/]);
  await page.getByRole('button', { name: 'Year' }).click();
  await expect(page.getByRole('columnheader', { name: 'Year' })).toHaveAttribute('aria-sort', 'ascending');
  await expect(lines).toHaveText([/Sky Harbour/, /Night Ferry Express/, /The Salt Ledger/, /Moss & Ember/]);

  // A larger screen has room for more, and all of a line opens the item.
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(page.getByRole('columnheader')).toHaveText(['Cover', 'Title', 'Platform', 'Maker', 'Genre', 'Year', 'Added']);
  await lines.filter({ hasText: 'Night Ferry Express' }).getByText('Puzzle').click({ force: true });
  await expect(page.getByRole('heading', { name: 'Night Ferry Express', level: 1 })).toBeVisible();
});

test('on the shelf every platform has its place, and a box comes forward before it opens', async ({ page, request }) => {
  await keep(request, ['Night Ferry Express', 'Sky Harbour', 'Moss & Ember', 'Tumble Town Deluxe', 'Harbour Lamps', 'The Salt Ledger']);
  await page.goto('/');
  await page.getByRole('button', { name: 'Shelf' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['PlayStation 2 1', 'Nintendo Switch 1', 'Wii 1', 'GameCube 1', 'CD 1', 'Books 1']);

  const box = page.getByRole('link', { name: 'Sky Harbour' });
  const { width } = await box.boundingBox();
  await box.click();
  await expect(page.getByRole('heading', { name: 'Sky Harbour, 2003' })).toBeVisible();
  await expect.poll(async () => (await box.boundingBox()).width).toBeGreaterThan(width * 4);
  expect(new URL(page.url()).pathname).toBe('/');
  await box.click();
  await expect(page.getByRole('heading', { name: 'Sky Harbour', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Collection' }).click();
  await expect(page.getByRole('heading', { name: 'Sky Harbour, 2003' })).toBeVisible();
  await sortBy(page, 'Title');
  await expect(page.locator('.spine')).toHaveText([/Harbour Lamps/, /Moss & Ember/, /Night Ferry Express/, /The Salt Ledger/, /Sky Harbour/, /Tumble Town Deluxe/]);
});

test('sweeping goes from one item to the next in the order of the collection, and back is one step', async ({ page, request }) => {
  await keep(request, ['Sky Harbour', 'Moss & Ember', 'Tumble Town Deluxe']);
  await page.goto('/');
  await sortBy(page, 'Title');
  await page.getByRole('link', { name: /Sky Harbour/ }).click();
  await expect(page.getByRole('heading', { name: 'Sky Harbour', level: 1 })).toBeVisible();
  const colorOf = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const before = { address: page.url(), color: await colorOf() };

  await page.locator('.strip').evaluate((strip) => strip.scrollBy({ left: strip.clientWidth, behavior: 'smooth' }));
  await expect(page.getByRole('heading', { name: 'Tumble Town Deluxe', level: 1 })).toBeVisible();
  await expect.poll(() => page.url()).not.toBe(before.address);
  expect(await colorOf()).not.toBe(before.color);
  await expect(page.getByRole('link', { name: /^Next/ })).toBeHidden();

  await page.locator('.strip').evaluate((strip) => strip.scrollBy({ left: -strip.clientWidth, behavior: 'smooth' }));
  await expect.poll(() => page.url()).toBe(before.address);
  await page.getByRole('link', { name: 'Next Tumble Town Deluxe' }).click();
  await expect(page.getByRole('heading', { name: 'Tumble Town Deluxe', level: 1 })).toBeVisible();
  await expect.poll(() => page.url()).not.toBe(before.address);
  await page.goBack();
  await expect(page.getByRole('list', { name: 'Collection' })).toBeVisible();
});

test('going back lands where one was, or at the item that one swept to', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  const titles = Array.from({ length: 40 }, (_, index) => `Shelf Filler ${index + 11}`);
  await Promise.all(titles.map((title) => request.post('/api/items', { data: { kind: 'game', title } })));
  await page.goto('/');
  await sortBy(page, 'Title');
  const list = page.getByRole('list', { name: 'Collection' });
  const tile = (title) => list.getByRole('link', { name: title });
  await expect(list.getByRole('listitem').first()).toHaveText(/^Shelf Filler 11/);
  await page.evaluate(() => window.scrollTo(0, 640));

  // Without pressing yet: the test scrolls by itself to what it presses.
  await tile('Shelf Filler 30').click({ trial: true });
  const place = await page.evaluate(() => window.scrollY);
  expect(place).toBeGreaterThan(300);
  await tile('Shelf Filler 30').click();
  await expect(page.getByRole('heading', { name: 'Shelf Filler 30', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Collection' }).click();
  await expect(tile('Shelf Filler 30')).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(place);

  await tile('Shelf Filler 30').click();
  for (const title of titles.slice(20, 30)) {
    await page.getByRole('link', { name: `Next ${title}` }).click();
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  }

  await page.goBack();
  await expect(tile('Shelf Filler 40')).toBeInViewport();
});

test('several items get the same place at once, each keeps what is its own, and that can be undone', async ({ page, request }) => {
  await keep(request, ['Sky Harbour', 'Night Ferry Express', 'Harbour Lamps', 'The Salt Ledger']);
  const read = async () => Object.fromEntries((await (await request.get('/api/items')).json()).items.map(({ title, details, copy }) => [title, { publisher: details.publisher, ...copy }]));
  const { items } = await (await request.get('/api/items')).json();
  const idOf = (title) => items.find((item) => item.title === title).id;
  await request.patch(`/api/items/${idOf('Sky Harbour')}`, { data: { copy: { location: 'Attic', tags: ['Gift'] } } });
  const before = await read();

  await page.goto('/');
  await page.getByRole('button', { name: 'Select' }).click();
  await page.getByRole('checkbox', { name: /Harbour Lamps/ }).click();
  await expect(page.getByText('1 selected')).toBeVisible();
  await page.getByRole('checkbox', { name: /Harbour Lamps/ }).click();
  await expect(page.getByRole('button', { name: 'Change' })).toBeDisabled();

  // Everything of one kind, whichever way it is shown.
  await page.getByRole('button', { name: /^Games/ }).click();
  await page.getByRole('button', { name: 'List' }).click();
  await page.getByRole('group', { name: 'Select' }).getByRole('button', { name: 'All' }).click();
  await expect(page.getByText('2 selected')).toBeVisible();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(2);
  await page.getByRole('button', { name: 'Change' }).click();

  const sheet = page.getByRole('dialog', { name: 'Change 2 items' });
  await expect(sheet.getByText('Place · differs')).toBeVisible();
  await writePlace(sheet, 'Study');
  await sheet.getByRole('button', { name: 'Complete', exact: true }).click();
  await sheet.getByRole('button', { name: 'As new' }).click();
  await sheet.getByRole('button', { name: 'As new' }).click();
  await sheet.getByLabel('Tags').fill('Flea market');

  // Down to what stands below the usual ones.
  await sheet.getByRole('button', { name: 'More' }).click();
  await sheet.getByLabel('Publisher').fill('Fabrikam');
  await sheet.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByText('2 items are changed')).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  expect(await read()).toEqual({
    ...before,
    'Sky Harbour': { publisher: 'Fabrikam', location: 'Study', completeness: 'complete', tags: ['Gift', 'Flea market'] },
    'Night Ferry Express': { publisher: 'Fabrikam', location: 'Study', completeness: 'complete', tags: ['Flea market'] },
  });
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(read).toEqual(before);
});

test('holding an item begins a choice, holding another one takes all between them, and back ends it in the same place', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  const titles = Array.from({ length: 40 }, (_, index) => `Shelf Filler ${index + 11}`);
  await Promise.all(titles.map((title) => request.post('/api/items', { data: { kind: 'game', title } })));
  await page.goto('/');
  await sortBy(page, 'Title');
  await page.evaluate(() => window.scrollTo(0, 640));
  const of = (title) => page.locator('.copy', { hasText: title });

  // As a finger does it: down, a while, and up, after which a browser may still report a press.
  const hold = async (title) => {
    const finger = { pointerType: 'touch', isPrimary: true, bubbles: true, clientX: 40, clientY: 200 };
    await of(title).dispatchEvent('pointerdown', finger);
    await page.waitForTimeout(500);
    await of(title).dispatchEvent('pointerup', finger);
    await of(title).dispatchEvent('click');
  };
  const place = () => page.evaluate(() => window.scrollY);
  await expect(of('Shelf Filler 26')).toBeVisible();
  const began = await place();
  await hold('Shelf Filler 26');
  await expect(page.getByRole('checkbox', { name: 'Shelf Filler 26' })).toBeChecked();
  await expect(page.getByText('1 selected')).toBeVisible();
  expect(await place()).toBe(began);
  await hold('Shelf Filler 31');
  await expect(page.getByText('6 selected')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Shelf Filler 29' }).press('Space');
  await expect(page.getByText('5 selected')).toBeVisible();

  const ended = await place();
  await page.goBack();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Scan' })).toBeVisible();
  expect(await place()).toBe(ended);

  // A finger that moves on is scrolling, and a short press opens the item as always.
  await of('Shelf Filler 26').dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true, bubbles: true, clientX: 40, clientY: 200 });
  await of('Shelf Filler 26').dispatchEvent('pointermove', { pointerType: 'touch', isPrimary: true, bubbles: true, clientX: 40, clientY: 170 });
  await page.waitForTimeout(500);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await of('Shelf Filler 26').click();
  await expect(page.getByRole('heading', { name: 'Shelf Filler 26', level: 1 })).toBeVisible();
});

test('the own places are chosen from, and what stands there goes along with a change', async ({ page, context, request }) => {
  await keep(request, ['Sky Harbour', 'Night Ferry Express'], { location: 'Attic' });
  await keep(request, ['Harbour Lamps'], { location: 'Study' });
  const read = async () => (await (await request.get('/api/items')).json()).items.map(({ title, copy }) => `${title}: ${copy.location ?? '-'}`).sort();

  // Another device that scans for the attic.
  const other = await context.newPage();
  await other.goto('/scan');
  await other.getByRole('button', { name: 'Same for all' }).click();

  // What was written to find one is no place of its own.
  await other.getByRole('button', { name: 'New place' }).click();
  await other.getByRole('textbox', { name: 'New place' }).fill('stu');
  await expect(other.getByRole('button', { name: 'Attic', exact: true })).toBeHidden();
  await other.getByRole('button', { name: 'Study', exact: true }).click();
  await other.getByRole('button', { name: 'Attic', exact: true }).click();

  await page.goto('/settings');
  await expect(page.getByText('2 places to choose from')).toBeVisible();
  await page.getByRole('link', { name: 'Change the places' }).click();
  const names = page.locator('.places').getByRole('textbox');
  const values = () => names.evaluateAll((boxes) => boxes.map(({ value }) => value).filter(Boolean));
  await page.getByRole('textbox', { name: 'New place' }).fill('Cellar');
  await page.getByRole('button', { name: 'Add the place' }).click();
  await expect.poll(values).toEqual(['Attic', 'Cellar', 'Study']);

  await page.getByRole('textbox', { name: 'Name of Attic' }).fill('Loft');
  await page.getByRole('textbox', { name: 'Name of Attic' }).press('Enter');
  await expect(page.getByText('It is called Loft now, also for 2 items')).toBeVisible();
  await expect.poll(values).toEqual(['Cellar', 'Loft', 'Study']);
  expect(await read()).toEqual(['Harbour Lamps: Study', 'Night Ferry Express: Loft', 'Sky Harbour: Loft']);
  await expect(other.getByRole('button', { name: 'Loft', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await other.close();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(values).toEqual(['Attic', 'Cellar', 'Study']);
  await expect.poll(read).toEqual(['Harbour Lamps: Study', 'Night Ferry Express: Attic', 'Sky Harbour: Attic']);

  // Two that turn out to be the same, and one that goes away with something in it.
  await page.getByRole('textbox', { name: 'Name of Study' }).fill('attic');
  await page.getByRole('textbox', { name: 'Name of Study' }).press('Enter');
  await expect(page.getByText('Attic exists already, and gets 1 item more.')).toBeVisible();
  await page.getByRole('button', { name: 'Make one' }).click();
  await expect.poll(values).toEqual(['Attic', 'Cellar']);
  await page.getByRole('button', { name: 'Remove: Attic' }).click();
  await expect(page.getByText('3 items stand there. Where do they go?')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cellar' }).click();
  await expect(page.getByText('3 items moved to Cellar')).toBeVisible();
  await expect.poll(values).toEqual(['Cellar']);
  expect(await read()).toEqual(['Harbour Lamps: Cellar', 'Night Ferry Express: Cellar', 'Sky Harbour: Cellar']);
});

test('a change is there at once, also on another device', async ({ page, context, request }) => {
  await keep(request, ['Sky Harbour']);
  const other = await context.newPage();
  await other.goto('/');
  await other.getByRole('link', { name: /Sky Harbour/ }).click();

  await page.goto('/');
  await page.getByRole('link', { name: /Sky Harbour/ }).click();
  await expect(page.getByText('Nothing is filled in yet')).toBeVisible();
  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Loose' }).click();
  await page.getByRole('button', { name: '4 of 5' }).click();
  await writePlace(page, 'Living room');
  await page.getByLabel('Price paid').fill('12,5');
  await page.getByLabel('Title', { exact: true }).fill('Sky Harbour II');
  await page.getByRole('button', { name: 'Save' }).click();
  for (const screen of [page, other]) {
    await expect(screen.getByRole('heading', { name: 'Sky Harbour II' })).toBeVisible();
    await expect(screen.locator('.facts').first()).toHaveText(/Loose.*Living room.*€12.50/);
    await expect(screen.getByRole('img', { name: '4 of 5' })).toBeVisible();
    await expect(screen.getByRole('textbox')).toHaveCount(0);
  }

  await other.close();
});

test('whoever goes back without saving can go on where they were', async ({ page, request }) => {
  await keep(request, ['Sky Harbour']);
  await page.goto('/');
  await page.getByRole('link', { name: /Sky Harbour/ }).click();
  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('link', { name: 'Edit', exact: true })).toBeVisible();
  await expect(page.getByText('Your changes are not saved.')).toBeHidden();

  await page.getByRole('link', { name: 'Edit', exact: true }).click();

  // Straight from the field, as with the back button of a phone.
  await page.getByLabel('Publisher').fill('Fabrikam');
  await page.goBack();
  await expect(page.locator('.facts')).toContainText('Contoso Games');
  await page.getByRole('button', { name: 'Go on editing' }).click();
  await expect(page.getByLabel('Publisher')).toHaveValue('Fabrikam');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.facts')).toContainText('Fabrikam');
  await expect(page.getByText('Your changes are not saved.')).toBeHidden();
});

test.describe('with a mistake', () => {
  test.use({ isRefused: true });

  test('another kind keeps the fields that it has as well, and a mistake is pointed out', async ({ page, request }) => {
    await keep(request, ['Sky Harbour']);
    await page.goto('/');
    await page.getByRole('link', { name: /Sky Harbour/ }).click();
    await page.getByRole('link', { name: 'Edit', exact: true }).click();
    await page.getByLabel('Region').fill('NTSC-U');
    await page.getByRole('group', { name: 'Kind' }).getByRole('button', { name: 'Film or series' }).click();
    await page.getByLabel('Barcode').fill('9520000101016');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('This is not a valid barcode. Check the digits.')).toBeVisible();
    await page.getByLabel('Barcode').fill('');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.facts')).toContainText('PEGI 7');
    const { items } = await (await request.get('/api/items')).json();
    expect(items[0]).toMatchObject({ kind: 'film', barcode: null, details: { genre: ['Adventure'], ageRating: 'PEGI 7' } });
    expect(Object.keys(items[0].details)).not.toContain('platform');
  });
});

test('one\'s own photo becomes the cover, and an item is deleted after a question', async ({ page, request }) => {
  await keep(request, ['Contoso Controller Pro']);
  await page.goto('/');
  await page.getByRole('link', { name: /Contoso Controller Pro/ }).click();
  const before = await page.locator('.stage img').getAttribute('src');
  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Change the cover' }).click();
  await page.getByLabel('Choose a picture').setInputFiles(fileURLToPath(new URL('./sample/covers/slow-machinery.webp', import.meta.url)));
  await expect(page.locator('.stage img')).not.toHaveAttribute('src', before);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('link', { name: 'Edit', exact: true })).toBeVisible();
  await expect(page.locator('.stage img')).not.toHaveAttribute('src', before);

  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Delete from the collection' }).click();
  await expect(page.getByRole('heading', { name: 'Delete Contoso Controller Pro?' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'Your collection starts here' })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
});

test('without a connection the collection opens and scanning goes on', async ({ page, context, request }) => {
  await keep(request, ['Sky Harbour', 'Moss & Ember']);
  await page.goto('/');
  await expect(page.locator('.covers li')).toHaveCount(2);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await expect.poll(() => page.locator('.covers img').evaluateAll((images) => images.every((image) => image.complete && image.naturalWidth > 0))).toBe(true);
  await page.waitForTimeout(600);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('No connection. This is what the device remembers.')).toBeVisible();
  await expect(page.locator('.covers li')).toHaveCount(2);
  expect(await page.locator('.covers img').evaluateAll((images) => images.every((image) => image.naturalWidth > 0))).toBe(true);
  expect(await page.evaluate(() => document.fonts.ready.then((fonts) => [...fonts].filter(({ status }) => status === 'loaded').map(({ family }) => family.replaceAll('"', ''))))).toContain('Instrument Sans Variable');
  await page.goto('/queue');
  await page.goto('/scan');
  await page.getByRole('button', { name: 'Type' }).click();
  await page.getByLabel(/^Barcode/).fill(find('Orbit Janitor').barcode);
  await page.getByRole('button', { name: 'Look up' }).click();
  await page.goto('/queue');
  await expect(row(page, find('Orbit Janitor').barcode)).toContainText('Waiting for a connection');

  await context.setOffline(false);
  await expect(row(page, 'Orbit Janitor')).toContainText('SNES', { timeout: 15_000 });
});

test.describe('on a slow connection', () => {
  // A service worker would fetch past the delay below.
  test.use({ serviceWorkers: 'block' });

  test('news that overtakes the queue is not lost', async ({ page, request, standIn }) => {
    await standIn({ mode: 'normal', delay: 3_000 });
    const ready = page.getByRole('heading', { name: 'Ready 1' });
    await page.route('**/api/queue', async (route) => {
      const beforeThat = await route.fetch();
      await expect(ready).toBeVisible();
      await route.fulfill({ response: beforeThat });
    });
    await enter(request, ['Orbit Janitor']);
    const answer = page.waitForResponse('**/api/queue');
    await page.goto('/queue');
    await (await answer).finished();
    await page.waitForTimeout(400);
    await expect(ready).toBeVisible();
  });
});

test('no screen is wider than a small phone, however long the texts are', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await keep(request, ['A Field Guide to Quiet Clouds', 'Harbour Lamps']);
  await enter(request, ['Lantern Tactics', 'Fjord Riders 98', 'A title without a single space:'.replaceAll(' ', '-').repeat(4)]);
  const { items } = await (await request.get('/api/items')).json();
  await expect.poll(async () => (await (await request.get('/api/queue')).json()).entries.every(({ state }) => state === 'check' || state === 'notFound')).toBe(true);
  const { entries } = await (await request.get('/api/queue')).json();
  await request.patch(`/api/items/${items[0].id}`, { data: { title: 'Clouds'.repeat(20), copy: { location: 'Attic'.repeat(20), tags: ['one', 'Two words'.repeat(9)], notes: 'x'.repeat(300) } } });
  for (const path of ['/', '/choose', ...items.flatMap(({ id }) => [`/items/${id}`, `/items/${id}/edit`]), '/queue', ...entries.map(({ id }) => `/queue/${id}`), '/scan', '/add', '/settings', '/settings/places']) {
    await page.goto(path);
    await page.locator('main').waitFor({ state: 'attached' });
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBe(0);
  }
});

test('the queue says why it waits, and goes on by itself', async ({ page, request, standIn }) => {
  await standIn({ mode: 'maximumReached' });
  await enter(request, ['Sky Harbour']);
  await page.goto('/queue');
  await expect(page.getByText('CretProduct reached its maximum for today.')).toBeVisible();
  await standIn({ mode: 'normal' });
  await page.getByRole('button', { name: 'Try now' }).click();
  await expect(row(page, 'Sky Harbour')).toContainText('PlayStation 2');
  await expect(page.getByText('CretProduct reached its maximum for today.')).toBeHidden();
});

test('the app speaks Dutch, and the data can be taken along', async ({ page, request }) => {
  await keep(request, ['Sky Harbour']);
  await page.goto('/settings');
  await expect(page.getByText('Connected to CretProduct 0.2.0')).toBeVisible();
  await page.getByRole('button', { name: 'Nederlands' }).click();
  await expect(page.getByRole('heading', { name: 'Instellingen' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Tabel (CSV)' }).click();
  expect((await download).suggestedFilename()).toBe('collection.csv');
});
