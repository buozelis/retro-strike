import { pal, Ramp, TRANSPARENT } from "./palette";
import { columnSprite } from "./sprite-def";

// Original money bag, authored for this project (see ASSETS.md).
const ART = [
  "....kkkk....",
  ".....kk.....",
  "....kbbk....",
  "...kGGGGk...",
  "..kGgyygGk..",
  ".kGgygggGGk.",
  ".kGggyygGGk.",
  ".kGggggyGGk.",
  ".kGgyyygGGk.",
  "..kGggggGk..",
  "...kkkkkk...",
];

const COLORS: Record<string, number> = {
  ".": TRANSPARENT,
  k: pal(Ramp.Gray, 1),
  b: pal(Ramp.Brown, 6),
  g: pal(Ramp.Olive, 11),
  G: pal(Ramp.Olive, 7),
  y: pal(Ramp.Yellow, 15),
};

export const MONEY_SPRITE = columnSprite(ART, COLORS, 0.3);
