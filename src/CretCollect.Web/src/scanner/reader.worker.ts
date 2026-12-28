import { prepareZXingModule, readBarcodes, type ReaderOptions } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { expandUpcE } from '../barcode';

// Looks for barcodes beside the drawing of the screen, so the picture of the camera stays smooth. The same reader runs
// in every browser: an iPhone has none of its own.

export interface ReadRequest {
  id: number;
  picture: ImageBitmap;
  // A photo is looked at more closely than one of the many pictures of a camera.
  isPhoto: boolean;
}

export interface ReadAnswer {
  id: number;
  codes: string[];
}

// Else the library fetches its program from another site.
prepareZXingModule({ overrides: { locateFile: () => wasmUrl }, fireImmediately: true });

const options: ReaderOptions = {
  formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'],
  tryHarder: true,
  tryRotate: true,
  tryInvert: false,
  // The price beside the barcode of some books is not part of it.
  eanAddOnSymbol: 'Ignore',
  maxNumberOfSymbols: 1,
};

const canvas = new OffscreenCanvas(1, 1);
const context = canvas.getContext('2d', { willReadFrequently: true });

// The reader looks along the lines and across them, so a code that lies halfway between is missed. In front of a camera
// people turn the box; a photo is turned here.
const straight = [0];
const straightAndTurned = [0, Math.PI / 4];

function draw(picture: ImageBitmap, turn: number): ImageData | undefined {
  const [width, height] = turn === 0 ? [picture.width, picture.height] : [picture.width + picture.height, picture.width + picture.height].map((sum) => Math.ceil(sum * Math.SQRT1_2));
  canvas.width = width ?? 1;
  canvas.height = height ?? 1;
  context?.translate(canvas.width / 2, canvas.height / 2);
  context?.rotate(turn);
  context?.drawImage(picture, -picture.width / 2, -picture.height / 2);
  return context?.getImageData(0, 0, canvas.width, canvas.height);
}

async function read({ picture, isPhoto }: ReadRequest): Promise<string[]> {
  try {
    for (const turn of isPhoto ? straightAndTurned : straight) {
      const pixels = draw(picture, turn);
      const results = pixels === undefined ? [] : await readBarcodes(pixels, isPhoto ? { ...options, tryInvert: true, tryDownscale: true, maxNumberOfSymbols: 8 } : options);
      const codes = results.filter(({ isValid }) => isValid).map(({ text, format }) => (format === 'UPCE' ? expandUpcE(text) : text));
      if (codes.length > 0) {
        return codes;
      }
    }

    return [];
  } finally {
    picture.close();
  }
}

addEventListener('message', ({ data }: MessageEvent<ReadRequest>) => {
  read(data)
    .catch(() => [])
    .then((codes) => postMessage({ id: data.id, codes } satisfies ReadAnswer))
    .catch(() => undefined);
});
