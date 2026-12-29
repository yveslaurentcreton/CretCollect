import type { Kind } from '../api.ts';

// How covers of all shapes get one size.

// As width by height. The boxes of a kind differ per platform and format, so these lie in between.
const frames: Record<Kind, number> = { game: 0.78, film: 0.74, music: 1, book: 0.66, other: 0.78 };

// For covers of several kinds beside each other: a box, with room for a square album and for a narrow book.
export const anyFrame = 0.78;

export const frameOf = (kind: Kind | null): number => (kind === null ? anyFrame : frames[kind]);

// What stands in the place of a cover that is not there.
export const blankRatio = 0.72;

// Nobody sees that a cover is this much narrower or lower than it is, and cutting off the same would hurt its letters.
const squeezedAtMost = 1.06;

// What differs more from the frame than this stands in it whole, on a blurred copy of itself.
const differsAtMost = 1.15;

export interface Fit {
  // In parts of the frame. What is more than 1 is cut off, the same on both sides.
  width: number;
  height: number;
  isWhole: boolean;
}

// Both as width by height.
export function fitInto(frame: number, cover: number): Fit {
  const isWider = cover > frame;
  const difference = isWider ? cover / frame : frame / cover;
  if (difference > differsAtMost) {
    return isWider ? { width: 1, height: 1 / difference, isWhole: true } : { width: 1 / difference, height: 1, isWhole: true };
  }

  const shown = Math.max(1, difference / squeezedAtMost);
  return isWider ? { width: shown, height: 1, isWhole: false } : { width: 1, height: shown, isWhole: false };
}
