// Films barcodes for a camera that is not there: Chromium plays the file as if someone holds one box after the other
// in front of the phone.
import { writeFileSync } from 'node:fs';
import { barsOf } from './barcode.mjs';

const perSecond = 10;

// One symbol as a picture, on the back of a box that is held a little askew.
function drawBox({ barcode, turn = 0, lean = 0, blur = 0, color = '#2b4a63', size = 1 }, x, y) {
  const bars = [...barsOf(barcode)].map((bit, index) => (bit === '1' ? `<rect x="${index * 4}" y="0" width="4" height="150"/>` : '')).join('');
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:620px;height:800px;background:${color};border-radius:8px;box-shadow:0 30px 60px #0009;transform:translate(-50%,-50%) perspective(1500px) rotate(${turn}deg) rotateY(${lean}deg) scale(${size});filter:blur(${blur}px)">
    <div style="position:absolute;left:50px;top:60px;width:520px;height:210px;background:#ffffff18"></div>
    <div style="position:absolute;left:92px;top:310px;background:#f7f5ef;padding:22px 28px 10px"><svg width="380" height="150">${bars}</svg><div style="font:26px/1.3 'Liberation Mono',monospace;letter-spacing:7px;text-align:center;color:#111">${barcode}</div></div>
    <div style="position:absolute;left:50px;top:590px;width:380px;height:14px;background:#ffffff30;box-shadow:0 30px #ffffff30,0 60px #ffffff20,0 90px #ffffff20"></div></div>`;
}

// A photo of one box, as large as a phone takes it.
export async function photographBarcode(context, barcode, turn) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1500, height: 1500 });
  await page.setContent(`<body style="margin:0;height:100vh;background:#4b3726">${drawBox({ barcode, turn, blur: 0.8 }, 750, 750)}</body>`);
  const photo = await page.screenshot({ type: 'jpeg', quality: 88 });
  await page.close();
  return photo;
}

// Each scene brings a box in, holds it and takes it away. Between two scenes the table is empty.
export async function filmBarcodes(browser, file, scenes, { width = 720, height = 1280, held = 9 } = {}) {
  const page = await browser.newPage({ viewport: { width, height } });
  const frames = [];
  const take = async (content) => {
    await page.setContent(`<body style="margin:0;height:100vh;overflow:hidden;background:radial-gradient(circle at 30% 20%,#8a6d4f,#4b3726)">${content}</body>`);
    frames.push(await page.screenshot({ type: 'jpeg', quality: 82 }));
  };
  for (const scene of scenes) {
    await take('');
    for (const away of [1, 0.35]) {
      await take(drawBox({ ...scene, blur: 7 * away }, width / 2 + width * away, height * 0.42));
    }

    // A hand is never still.
    for (let step = 0; step < held; step += 1) {
      await take(drawBox(scene, width / 2 + Math.sin(step * 1.7) * 7, height * 0.42 + Math.cos(step * 1.3) * 6));
    }

    await take(drawBox({ ...scene, blur: 6 }, width / 2 - width * 0.6, height * 0.42));
  }

  await page.close();
  writeFileSync(file, Buffer.concat(frames));
  return { frames: frames.length, seconds: frames.length / perSecond };
}
