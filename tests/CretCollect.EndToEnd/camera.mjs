import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { barsOf } from './sample/barcode.mjs';
import { find } from './sample/catalogue.mjs';

// What the camera of the tests sees, one box after the other.
export const boxes = [
  { barcode: find('Sky Harbour').barcode, turn: -4, color: '#3d2466' },
  { barcode: find('The Salt Ledger').barcode, turn: 6, lean: 14, color: '#5c1420' },
  { barcode: find('Harbour Lamps').barcode, turn: -9, size: 0.75, color: '#0b3440' },
];

// The film of them for Chromium, made before the run starts.
export const film = path.join(path.dirname(fileURLToPath(import.meta.url)), 'test-results', 'boxes.mjpeg');

// WebKit cannot play a film as its camera, so there the page itself draws the boxes.
export const drawCamera = (page) => page.addInitScript(drawBoxes, boxes.map((box) => ({ ...box, bars: barsOf(box.barcode) })));

// Runs in the page.
function drawBoxes(boxes) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1080, 1920];
  const context = canvas.getContext('2d');
  const draw = () => {
    const now = performance.now();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#6b5138';
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Each box is held for a second and a half, so that a busy machine sees it twice. In between the table is empty.
    const round = now / 1_800;
    if (round % 1 < 0.17) {
      return;
    }

    const { bars, turn, color, size = 1 } = boxes[Math.floor(round) % boxes.length];
    context.translate(540 + Math.sin(now / 110) * 8, 900 + Math.cos(now / 140) * 8);
    context.rotate((turn * Math.PI) / 180);
    context.scale(size, size);
    context.fillStyle = color;
    context.fillRect(-450, -600, 900, 1_200);
    context.fillStyle = '#f7f5ef';
    context.fillRect(-345, -140, 690, 300);
    context.fillStyle = '#000';
    [...bars].forEach((bar, index) => bar === '1' && context.fillRect(-285 + index * 6, -110, 6, 220));
  };

  // The player of WebKit stands still now and then when the machine is busy, while its clock goes on. So the picture to
  // read comes from the drawing itself.
  const makeBitmap = window.createImageBitmap.bind(window);
  window.createImageBitmap = (source, ...rest) => makeBitmap(source instanceof HTMLVideoElement ? canvas : source, ...rest);
  const getUserMedia = async () => {
    setInterval(draw, 33);
    return canvas.captureStream(30);
  };
  const enumerateDevices = async () => [{ kind: 'videoinput', deviceId: 'drawn' }];
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia, enumerateDevices } });
}
