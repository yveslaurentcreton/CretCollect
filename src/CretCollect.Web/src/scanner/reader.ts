import type { ReadAnswer, ReadRequest } from './reader.worker';

let worker: Worker | undefined;
let lastId = 0;
const waiting = new Map<number, (codes: string[]) => void>();

// Started when the scan screen opens, and kept: loading the reader takes a moment.
function start(): Worker {
  if (worker === undefined) {
    worker = new Worker(new URL('./reader.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<ReadAnswer>) => {
      waiting.get(data.id)?.(data.codes);
      waiting.delete(data.id);
    };
  }

  return worker;
}

export const warmUp = (): void => void start();

// The codes on a picture. The picture is used up.
export function readPicture(picture: ImageBitmap, isPhoto = false): Promise<string[]> {
  const id = (lastId += 1);
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    start().postMessage({ id, picture, isPhoto } satisfies ReadRequest, [picture]);
  });
}

const largestPhoto = 2_000;

export async function readPhoto(photo: Blob): Promise<string[]> {
  const picture = await createImageBitmap(photo);
  const scale = Math.min(1, largestPhoto / Math.max(picture.width, picture.height));
  const smaller = scale === 1 ? picture : await createImageBitmap(picture, { resizeWidth: Math.round(picture.width * scale), resizeHeight: Math.round(picture.height * scale), resizeQuality: 'high' });
  return readPicture(smaller, true);
}
