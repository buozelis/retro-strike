import { pal, Ramp, TRANSPARENT } from "./palette";
import { columnSprite, type SpriteDef } from "./sprite-def";

// Original hand grenade and blast frames, authored for this project (see ASSETS.md).
const GRENADE = [
  "..kkk..",
  "...wk..",
  ".kGGGk.",
  "kGgGgGk",
  "kgGgGgk",
  "kGgGgGk",
  ".kGGGk.",
  "..kkk..",
];

const FIRE = [
  "......y..y......",
  "...y.yyyyyy.y...",
  "....yyYYYYyy....",
  "..yyYYYYYYYYyy..",
  ".yyYYYwwwwYYYyy.",
  "..yYYwwwwwwYYy..",
  "yyYYwwwwwwwwYYyy",
  ".yYYwwwwwwwwYYy.",
  ".yYYwwwwwwwwYYy.",
  "yyYYwwwwwwwwYYyy",
  "..yYYwwwwwwYYy..",
  ".yyYYYwwwwYYYyy.",
  "..yyYYYYYYYYyy..",
  "....yyYYYYyy....",
  "...y.yyyyyy.y...",
  "......y..y......",
];

const SMOKE = [
  ".....d..d.......",
  "...dddrrdd.d....",
  "..ddrryyrrdd....",
  ".ddrryYYyyrrd...",
  "..dryyYYYYyrdd..",
  ".ddryYYYYYYyrdd.",
  "ddryyYYYYYYyyrdd",
  ".drryYYYYYYyrrd.",
  ".ddryyYYYYyyrrd.",
  "ddrryyyYYyyyrrdd",
  ".ddrryyyyyyrrdd.",
  "..ddrrryyyrrdd..",
  "...dddrrrrddd...",
  "....d.dddd.d....",
  "......d..d......",
  "................",
];

const COLORS: Record<string, number> = {
  ".": TRANSPARENT,
  k: pal(Ramp.Gray, 1),
  w: pal(Ramp.Yellow, 15),
  g: pal(Ramp.Olive, 9),
  G: pal(Ramp.Olive, 5),
  y: pal(Ramp.Orange, 13),
  Y: pal(Ramp.Yellow, 14),
  r: pal(Ramp.Red, 10),
  d: pal(Ramp.Gray, 4),
};

export const GRENADE_SPRITE = columnSprite(GRENADE, COLORS, 0.2);

/** Blast frames, oldest last: a growing fireball that turns to smoke. */
const EXPLOSION_FRAMES: readonly SpriteDef[] = [
  columnSprite(FIRE, COLORS, 0.5),
  columnSprite(FIRE, COLORS, 0.9),
  columnSprite(SMOKE, COLORS, 1.1),
  columnSprite(SMOKE, COLORS, 1.2),
];

/** Frame for a blast `progress` (0..1) of the way through its lifetime. */
export function explosionFrame(progress: number): SpriteDef {
  const i = Math.min(EXPLOSION_FRAMES.length - 1, Math.max(0, Math.floor(progress * EXPLOSION_FRAMES.length)));
  return EXPLOSION_FRAMES[i] as SpriteDef;
}
