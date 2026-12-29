// Colours, as the service gives them: #rrggbb.

type Channels = [red: number, green: number, blue: number];

const read = (color: string): Channels => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255) as Channels;
const write = (channels: Channels): string => `#${channels.map((channel) => Math.round(channel * 255).toString(16).padStart(2, '0')).join('')}`;
const light = (channel: number): number => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);

export interface Tone {
  // From 0 to 1.
  lightness: number;
  // 0 is grey, and the strongest colours of a screen are about 0.3.
  chroma: number;
  // In degrees, with red at about 25.
  hue: number;
}

// In OKLCH, where an equal step looks equally large in every colour.
export function toneOf(color: string): Tone {
  const [red, green, blue] = read(color).map(light) as Channels;
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { lightness: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, chroma: Math.hypot(a, b), hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

function luminanceOf(color: string): number {
  const [red, green, blue] = read(color).map(light) as Channels;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

// As the accessibility guidelines count it: 1 for equal colours, 21 for black on white.
export function contrastOf(color: string, other: string): number {
  const [dark = 0, bright = 0] = [luminanceOf(color), luminanceOf(other)].sort((left, right) => left - right);
  return (bright + 0.05) / (dark + 0.05);
}

const mix = (color: string, other: string, part: number): string => {
  const [from, to] = [read(color), read(other)];
  return write(from.map((channel, index) => channel + ((to[index] ?? 0) - channel) * part) as Channels);
};

// Small letters need 4.5. A little more reads better, and is not always there: on a middle grey even black gives 4.6.
const wanted = 5.2;

// The colour of letters on a ground: as close to the asked one as can be read.
export function inkOn(ground: string, color: string): string {
  const end = contrastOf(ground, '#ffffff') > contrastOf(ground, '#000000') ? '#ffffff' : '#000000';
  const steps = Array.from({ length: 11 }, (_, step) => mix(color, end, step / 10));
  return steps.find((ink) => contrastOf(ground, ink) >= wanted) ?? end;
}
