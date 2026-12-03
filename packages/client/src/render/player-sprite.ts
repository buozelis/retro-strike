import { pal, Ramp, TRANSPARENT } from "./palette";
import type { SpriteDef } from "./sprite-def";

// Original 24×40 front-facing soldier, authored for this project (see ASSETS.md).
// `g`/`G`/`d` use the green ramp, which is recoloured per player.
const ART = [
  "........................",
  "..........kkkk..........",
  "........kkGGGGkk........",
  ".......kGgggggGGk.......",
  ".......kGggggggGk.......",
  ".......kkkkkkkkkk.......",
  ".......kssssssssk.......",
  ".......ksekssekSk.......",
  ".......kssssssssk.......",
  ".......kSssmmssSk.......",
  "........kSSssSSk........",
  ".........kkkkkk.........",
  "......kkkGggggGkkk......",
  ".....kGggggggggggGk.....",
  "....kGgggggggggggggk....",
  "....kGggdgggggggdggk....",
  "....kGggdggwwwwwwwwwk...",
  "...kGggkdggwkkkkkkkwk...",
  "...kGgk.dggwwwwwwwwwk...",
  "...kSsk.dgggggggdggGk...",
  "...kSsk.kGgggggggGGk....",
  "...kkk..kGggggggggGk....",
  "........kbbbbbbbbbbk....",
  "........kbbyybbbbbbk....",
  "........kGggggkgggGk....",
  "........kGgggk.kggGk....",
  "........kGgggk.kggGk....",
  "........kGgggk.kggGk....",
  "........kGgggk.kggGk....",
  "........kGddgk.kgddk....",
  "........kGddgk.kgddk....",
  "........kGddgk.kgddk....",
  "........kGggk...kggk....",
  "........kGggk...kggk....",
  "........kGggk...kggk....",
  ".......kbbbbk...kbbbk...",
  "......kbbbbbk...kbbbbk..",
  "......kkkkkkk...kkkkkk..",
  "........................",
  "........................",
];

const COLORS: Record<string, number> = {
  ".": TRANSPARENT,
  k: pal(Ramp.Gray, 1),
  g: pal(Ramp.Green, 10),
  G: pal(Ramp.Green, 7),
  d: pal(Ramp.Green, 4),
  s: pal(Ramp.Skin, 13),
  S: pal(Ramp.Skin, 9),
  e: pal(Ramp.Gray, 15),
  m: pal(Ramp.Red, 7),
  b: pal(Ramp.Brown, 5),
  y: pal(Ramp.Yellow, 12),
  w: pal(Ramp.Gray, 8),
};

export const SPRITE_W = ART[0]?.length ?? 0;
export const SPRITE_H = ART.length;

/** Column-major palette indices (x * SPRITE_H + y), for fast vertical stripes. */
export const PLAYER_SPRITE = new Uint8Array(SPRITE_W * SPRITE_H);
ART.forEach((row, y) => {
  for (let x = 0; x < SPRITE_W; x++) PLAYER_SPRITE[x * SPRITE_H + y] = COLORS[row[x] as string] ?? TRANSPARENT;
});

// Skin, Floor, Stone and Brick read too close to Brown, Gray and Red, so the last four tints are
// darkened ramps instead (shade s → s - DARK).
const DARK = 5;
const TINT_RAMPS: readonly { ramp: number; dark: number }[] = [
  ...[Ramp.Green, Ramp.Red, Ramp.Blue, Ramp.Yellow, Ramp.Purple, Ramp.Cyan, Ramp.Orange, Ramp.Gray].map((ramp) => ({ ramp, dark: 0 })),
  ...[Ramp.Pink, Ramp.Brown, Ramp.Olive, Ramp.Metal].map((ramp) => ({ ramp, dark: 0 })),
  ...[Ramp.Red, Ramp.Blue, Ramp.Cyan, Ramp.Gray].map((ramp) => ({ ramp, dark: DARK })),
];

/** Translation tables (Doom-style) that move the green ramp to each player's colour. */
export const TINTS: Uint8Array[] = TINT_RAMPS.map(({ ramp, dark }) => {
  const table = new Uint8Array(256);
  for (let i = 0; i < 256; i++) table[i] = i >> 4 === Ramp.Green ? pal(ramp, (i & 15) - dark) : i;
  return table;
});

export const PLAYER_DEF: SpriteDef = { width: SPRITE_W, height: SPRITE_H, data: PLAYER_SPRITE, worldHeight: 0.9 };

export function tintForPlayer(id: number): Uint8Array {
  return TINTS[(id - 1) % TINTS.length] as Uint8Array;
}
