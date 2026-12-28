export const COVER_W = 2.1;
export const COVER_H = 2.96;
export const COVER_THICK = 0.068;
export const PAGE_W = 2.0;
export const PAGE_H = 2.86;
export const HALF_THICK = 0.195;
export const SPINE_DEPTH = HALF_THICK * 2 + COVER_THICK * 2;
export const BLOCK_SPINE_INSET = 0.028;

export const LEVEL_DURATION = 0.35;
export const OPEN_DURATION = 12.5;
export const INK_REVEAL_DURATION = 0.78;

export const OPENING_TIMELINE = {
  coverEnd: 1.7,
  flip1Start: 3.9,
  flip1End: 5.25,
  flip2Start: 7.45,
  flip2End: 8.8,
  flip3Start: 11.0,
  flip3End: 12.5,
} as const;

export const STORY_STOP_PROGRESS = [0, 1 / 3, 2 / 3, 1] as const;
export const STORY_STOP_COUNT = STORY_STOP_PROGRESS.length;

// Measured crop region over 01_closed_book.webp isolating the clean front cover
export const CLOSED_COVER_CROP = { x: 0.1906, y: 0.1597, w: 0.617, h: 0.6871 };
export const PAGE_CANVAS_W = 1200;
export const PAGE_CANVAS_H = 1600;

export function getNearestStoryStop(progress: number): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < STORY_STOP_COUNT; i++) {
    const dist = Math.abs(progress - STORY_STOP_PROGRESS[i]);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

export function pageArchHeight(uFromSpine: number): number {
  return -0.022 * Math.pow(1 - uFromSpine, 2.2) + Math.sin(uFromSpine * Math.PI) * 0.026;
}
