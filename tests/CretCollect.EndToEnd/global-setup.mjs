import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { film } from './camera.mjs';
import { compose, stacks } from './compose.mjs';
import { find } from './sample/catalogue.mjs';
import { filmBarcodes } from './sample/film-barcodes.mjs';

const makeFilm = async () => {
  mkdirSync(path.dirname(film), { recursive: true });
  const browser = await chromium.launch();
  await filmBarcodes(browser, film, [
    { barcode: find('Sky Harbour').barcode, turn: -4, color: '#3d2466' },
    { barcode: find('The Salt Ledger').barcode, turn: 6, lean: 14, color: '#5c1420' },
    { barcode: find('Harbour Lamps').barcode, turn: -9, size: 0.75, color: '#0b3440' },
  ]);
  await browser.close();
};

// A fresh start: the volumes of an earlier run are removed first. `--wait` returns once the health check passes.
const start = async (stack) => {
  await compose(stack, 'down', '--volumes', '--remove-orphans');
  await compose(stack, 'up', '--detach', '--wait');
};

export default async function globalSetup() {
  await Promise.all([makeFilm(), ...stacks.map(start)]);
  return () => Promise.all(stacks.map((stack) => compose(stack, 'down', '--volumes', '--remove-orphans')));
}
