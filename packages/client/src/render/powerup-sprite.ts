import { PowerupKind } from "@rs/shared";
import { pal, Ramp, TRANSPARENT } from "./palette";
import { columnSprite, type SpriteDef } from "./sprite-def";

// Original power-up orbs, authored for this project (see ASSETS.md). The rim (`P`/`C`) pulses.

// DOUBLE DAMAGE: a white skull inside a red orb with a purple rim.
export const DAMAGE_ART = [
  "....kkkkkk....",
  "..kkPPPPPPkk..",
  ".kPPrrrrrrPPk.",
  ".kPrrwwwwrrPk.",
  "kPrrwwwwwwrrPk",
  "kPrwkkwwkkwrPk",
  "kPrwkkwwkkwrPk",
  "kPrwwwwwwwwrPk",
  "kPrrwwkkwwrrPk",
  "kPrrrwwwwrrrPk",
  ".kPrrwkwkwrPk.",
  ".kPPrrrrrrPPk.",
  "..kkPPPPPPkk..",
  "....kkkkkk....",
];

// SPEED: a yellow lightning bolt inside a dark cyan orb.
export const SPEED_ART = [
  "....kkkkkk....",
  "..kkCCCCCCkk..",
  ".kCCcccYYcCCk.",
  ".kCcccYYcccCk.",
  "kCcccYYcccccCk",
  "kCccYYYYYcccCk",
  "kCcccccYYcccCk",
  "kCccccYYccccCk",
  "kCcccYYcccccCk",
  "kCcccYccccccCk",
  ".kCcYccccccCk.",
  ".kCCccccccCCk.",
  "..kkCCCCCCkk..",
  "....kkkkkk....",
];

const colors = (glow: number): Record<string, number> => ({
  ".": TRANSPARENT,
  k: pal(Ramp.Gray, 1),
  P: pal(Ramp.Purple, 7 + glow),
  r: pal(Ramp.Red, 7 + glow / 2),
  w: pal(Ramp.Gray, 14),
  C: pal(Ramp.Cyan, 8 + glow),
  c: pal(Ramp.Blue, 4),
  Y: pal(Ramp.Yellow, 13 + glow / 2),
});

const WORLD_HEIGHT = 0.35;
const PULSE_MS = 250;

/** [dim, bright] frames per PowerupKind. */
const FRAMES: Record<number, readonly [SpriteDef, SpriteDef]> = {
  [PowerupKind.Damage]: [columnSprite(DAMAGE_ART, colors(0), WORLD_HEIGHT), columnSprite(DAMAGE_ART, colors(5), WORLD_HEIGHT)],
  [PowerupKind.Speed]: [columnSprite(SPEED_ART, colors(0), WORLD_HEIGHT), columnSprite(SPEED_ART, colors(5), WORLD_HEIGHT)],
};

export function powerupSprite(kind: number, nowMs: number): SpriteDef {
  const frames = FRAMES[kind] ?? FRAMES[PowerupKind.Damage]!;
  return frames[Math.floor(nowMs / PULSE_MS) % 2] as SpriteDef;
}
