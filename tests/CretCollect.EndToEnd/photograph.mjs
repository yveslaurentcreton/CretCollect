// Photographs the app with the things of the catalogue, for the documentation site. Build the image first, as for the
// tests, and then:
//
//   npm run photos
//
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
import { film } from './camera.mjs';
import { compose, portsOf } from './compose.mjs';
import { catalogue, fillers, find } from './sample/catalogue.mjs';
import { filmBarcodes } from './sample/film-barcodes.mjs';

const stack = 0;
const { app, standIn } = portsOf(stack);
const base = `http://localhost:${app}`;
const folder = new URL('../../website/src/assets/screens/', import.meta.url);

const styles = '*{animation:none!important;transition:none!important}';

const send = async (path, body, method = 'POST') => (await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const control = (settings) => fetch(`http://127.0.0.1:${standIn}/control`, { method: 'POST', body: JSON.stringify(settings) });
const readQueue = async () => (await (await fetch(`${base}/api/queue`)).json()).entries;
const enter = (entries, copy = {}) => send('/api/queue', { codes: entries.map((entry) => ({ id: randomUUID(), text: entry.barcode, kind: entry.type === 'general' ? null : entry.type, copy })) });

async function settle() {
  for (;;) {
    const entries = await readQueue();
    if (entries.every(({ state }) => state !== 'waiting' && state !== 'searching')) {
      return entries;
    }

    await new Promise((resolve) => setTimeout(resolve, 150));
  }
}

const inDoubt = ['Fjord Riders 98', 'Lantern Tactics'];
const notYet = ['Harbour Lamps', 'The Umbrella Thieves', 'Deep Signal Nine', 'Orbit Janitor', 'Tumble Town Deluxe'];

async function fillCollection() {
  await control({ delay: 80 });
  await enter(catalogue.filter(({ title }) => ![...inDoubt, ...notYet].includes(title)));
  const places = ['Living room', 'Attic, shelf 2', 'Study'];
  for (const [index, { id, proposal }] of (await settle()).reverse().entries()) {
    const copy = { location: places[index % 3], condition: ['mint', 'veryGood', 'good'][index % 3], rating: 3 + (index % 3) };
    await send(`/api/queue/${id}/keep`, { copy: proposal.kind === 'game' ? { ...copy, completeness: 'complete', progress: 'done' } : copy });
  }
}

// Two that ask something, several that are ready, and one that is looked up for as long as the photos take.
async function fillQueue() {
  await Promise.all((await readQueue()).map(({ id }) => fetch(`${base}/api/queue/${id}`, { method: 'DELETE' })));
  await control({ delay: 80 });
  await enter([...notYet.filter((title) => title !== 'Deep Signal Nine'), ...inDoubt].map(find));
  await settle();
  await control({ delay: 600_000 });
  await enter([find('Deep Signal Nine')]);
}

async function fillShelf(browser) {
  const page = await browser.newPage();
  const games = Object.entries(fillers).flatMap(([platform, titles]) => Object.entries(titles).map(([title, colors]) => ({ platform, title, colors })));
  const covers = await page.evaluate(
    (all) =>
      all.map(({ colors: [ground, ink] }) => {
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [300, 400];
        const context = canvas.getContext('2d');
        context.fillStyle = ground;
        context.fillRect(0, 0, 300, 400);
        context.fillStyle = ink;
        context.fillRect(70, 130, 160, 160);
        return canvas.toDataURL('image/png').split(',')[1];
      }),
    games,
  );
  await page.close();
  for (const [index, { platform, title }] of games.entries()) {
    const picture = await (await fetch(`${base}/api/pictures`, { method: 'POST', body: Buffer.from(covers[index], 'base64') })).json();
    await send('/api/items', { kind: 'game', title, pictureId: picture.id, details: { platform } });
  }
}

async function photograph(browser, name, path, prepare = async () => {}, options = {}) {
  const take = async (colorScheme) => {
    const context = await browser.newContext({ ...(options.isWide ? { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 } : { ...devices['Pixel 7'], viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 }), colorScheme, locale: 'en-GB', bypassCSP: true, serviceWorkers: 'block', permissions: ['camera'] });
    const page = await context.newPage();
    await page.addInitScript((chosen) => localStorage.setItem('preferences', JSON.stringify(chosen)), options.prefer ?? {});
    if (!options.hasCamera) {
      // It would go on scanning, and change the queue.
      await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined }));
    }

    await page.goto(base + path);
    await page.addStyleTag({ content: styles });
    await prepare(page);
    await page.waitForTimeout(500);
    const png = (await page.screenshot({ type: 'png' })).toString('base64');
    const webp = await page.evaluate(async (source) => {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
      return canvas.toDataURL('image/webp', 0.86).split(',')[1];
    }, png);
    writeFileSync(new URL(`${name}-${colorScheme}.webp`, folder), Buffer.from(webp, 'base64'));
    await context.close();
  };
  await Promise.all((options.schemes ?? ['light', 'dark']).map(take));
}

mkdirSync(folder, { recursive: true });
mkdirSync(new URL('./test-results/', import.meta.url), { recursive: true });
const plain = await chromium.launch();
await Promise.all([
  compose(stack, 'down', '--volumes', '--remove-orphans').then(() => compose(stack, 'up', '--detach', '--wait')),
  filmBarcodes(plain, film, [{ barcode: find('Tumble Town Deluxe').barcode, turn: 4, color: '#1c8f7c' }, { barcode: find('The Salt Ledger').barcode, turn: -5, color: '#5c1420' }, { barcode: find('Orbit Janitor').barcode, turn: 3, color: '#24104f' }], { held: 75 }),
]);
await plain.close();
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${film}`] });
try {
  await fillCollection();
  const seen = (selector) => (page) => page.waitForSelector(selector);
  await Promise.all([photograph(browser, 'collection', '/', seen('.covers img')), photograph(browser, 'collection-wide', '/', seen('.covers img'), { isWide: true })]);
  const { items } = await (await fetch(`${base}/api/items`)).json();
  await photograph(browser, 'item', `/items/${items.find(({ title }) => title === 'Moss & Ember').id}`, seen('.stage img'));

  // While the first box is found, the next ones are looked up.
  await control({ delay: 3_000 });
  await photograph(browser, 'scan', '/add', (page) => page.waitForSelector('.row:has-text("Tumble Town") img'), { schemes: ['dark'], hasCamera: true });
  await fillQueue();
  await photograph(browser, 'queue', '/add', async (page) => {
    await page.waitForSelector('.row:has-text("Harbour Lamps") img');
    await page.locator('.rows:has-text("Your choice")').evaluate((group) => window.scrollTo(0, group.getBoundingClientRect().top - 12));
  });
  const [{ id }] = (await readQueue()).filter(({ proposal }) => proposal?.title === 'Fjord Riders 98');
  await photograph(browser, 'choice', `/add/${id}`, seen('.asks'));
  await fillShelf(browser);
  const pull = async (page) => {
    await page.getByRole('button', { name: /^Games/ }).click();
    await page.getByRole('link', { name: 'Sky Harbour' }).click();
    await page.waitForSelector('.front img');
  };
  await Promise.all([photograph(browser, 'shelf', '/', pull, { prefer: { view: 'spines' } }), photograph(browser, 'shelf-wide', '/', pull, { prefer: { view: 'spines' }, isWide: true })]);
} finally {
  await browser.close();
  await compose(stack, 'down', '--volumes', '--remove-orphans');
}
