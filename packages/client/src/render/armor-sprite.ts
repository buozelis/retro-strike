import { pal, Ramp, TRANSPARENT } from "./palette";
import { columnSprite } from "./sprite-def";

// Original armor vest pickup, authored for this project (see ASSETS.md).
const ART = [
  "...kkk..kkk...",
  "..kBBk..kBBk..",
  "..kBbkkkkbBk..",
  ".kBbbbbbbbbBk.",
  ".kBbbwwwwbbBk.",
  ".kBbwbbbbwbBk.",
  ".kBbbwwwwbbBk.",
  ".kBbbbbbbbbBk.",
  ".kBbbbbbbbbBk.",
  "..kBbbbbbbBk..",
  "..kkkkkkkkkk..",
];

const COLORS: Record<string, number> = {
  ".": TRANSPARENT,
  k: pal(Ramp.Gray, 1),
  B: pal(Ramp.Blue, 5),
  b: pal(Ramp.Blue, 9),
  w: pal(Ramp.Gray, 14),
};

export const ARMOR_SPRITE = columnSprite(ART, COLORS, 0.35);
