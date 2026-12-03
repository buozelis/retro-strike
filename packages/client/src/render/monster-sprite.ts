import { pal, Ramp, TRANSPARENT } from "./palette";
import { columnSprite } from "./sprite-def";

// Original hunched horned demon, authored for this project (see ASSETS.md).
const ART = [
  "....k............k....",
  "...kyk..........kyk...",
  "...kyyk........kyyk...",
  "....kyyk.kkkk.kyyk....",
  ".....kykRRRRRRkyk.....",
  "......kRRrrrrRRk......",
  ".....kRrYYrrYYrRk.....",
  ".....kRrYkrrkYrRk.....",
  ".....kRrrrrrrrrRk.....",
  "......kRrwkwkwrRk.....",
  "......kRrkwkwkRk......",
  ".......kRRrrRRk.......",
  "....kkkRRrrrrRRkkk....",
  "...kRRrrrrrrrrrrRRk...",
  "..kRrrkrrrrrrrrkrrRk..",
  "..kRrk.kRrrrrRk.krRk..",
  ".kRrk..kRrbbrRk..kRrk.",
  ".kyk...kRrbbrRk...kyk.",
  "kyyk...kRrrrrRk...kyyk",
  ".kk....kRRkkRRk....kk.",
  "......kRrk..kRrk......",
  "......kRrk..kRrk......",
  ".....kRrrk..kRrrk.....",
  ".....kyyyk..kyyyk.....",
];

const COLORS: Record<string, number> = {
  ".": TRANSPARENT,
  k: pal(Ramp.Gray, 1),
  R: pal(Ramp.Red, 5),
  r: pal(Ramp.Red, 9),
  b: pal(Ramp.Brown, 6),
  Y: pal(Ramp.Yellow, 15),
  y: pal(Ramp.Stone, 12),
  w: pal(Ramp.Gray, 15),
};

export const MONSTER_SPRITE = columnSprite(ART, COLORS, 0.8);
