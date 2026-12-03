import { pal, Ramp } from "./palette";

export const TEX_SIZE = 64;
export type Texture = Uint8Array; // TEX_SIZE × TEX_SIZE palette indices, row-major

/** Deterministic hash noise in [0, 1). */
function noise(x: number, y: number, seed: number): number {
  let h = Math.imul(x * 374761393 + y * 668265263 + seed * 2147483647, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

function make(fn: (x: number, y: number) => number): Texture {
  const tex = new Uint8Array(TEX_SIZE * TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y++) for (let x = 0; x < TEX_SIZE; x++) tex[y * TEX_SIZE + x] = fn(x, y);
  return tex;
}

const sandstone = make((x, y) => {
  const row = Math.floor(y / 16);
  const bx = x + (row % 2) * 16;
  const block = Math.floor(bx / 32) + row * 5;
  if (y % 16 === 0 || bx % 32 === 0) return pal(Ramp.Brown, 7);
  const weathered = noise(x >> 2, y >> 2, 11) < 0.08 ? -3 : 0;
  return pal(Ramp.Skin, 9 + Math.floor(noise(block, row, 10) * 3) + Math.floor(noise(x, y, 12) * 2) + weathered);
});

const crate = make((x, y) => {
  const px = x % 32;
  const py = y % 32;
  if (px < 2 || py < 2 || px > 29 || py > 29) return pal(Ramp.Brown, 3);
  if (Math.abs(px - py) < 2 || Math.abs(px + py - 31) < 2) return pal(Ramp.Brown, 5);
  const plank = Math.floor(py / 8);
  if (py % 8 === 0) return pal(Ramp.Brown, 4);
  return pal(Ramp.Brown, 8 + Math.floor(noise(plank, x >> 3, 13) * 2) + Math.floor(noise(x, y, 14) * 2));
});

const plaster = make((x, y) => {
  const crack = noise(x >> 1, y >> 4, 15) < 0.04;
  if (crack) return pal(Ramp.Floor, 6);
  if (y > 52) return pal(Ramp.Floor, 8 + Math.floor(noise(x, y, 16) * 2));
  return pal(Ramp.Yellow, 9 + Math.floor(noise(x >> 2, y >> 2, 17) * 2) - (noise(x, y, 18) < 0.2 ? 1 : 0));
});

/** Desert sand. */
export const FLOOR_TEXTURE = make((x, y) => {
  const ripple = Math.floor((y + Math.sin(x / 6) * 3) / 8) % 2 === 0 ? 1 : 0;
  return pal(Ramp.Skin, 9 + ripple + Math.floor(noise(x, y, 6) * 2) - (noise(x, y, 7) < 0.06 ? 2 : 0));
});

/** Pale sky with faint cloud streaks. */
export const CEILING_TEXTURE = make((x, y) => {
  const cloud = noise(x >> 3, y >> 2, 8) < 0.25 ? 1 : 0;
  return pal(Ramp.Blue, 12 + cloud + Math.floor(noise(x, y, 9) * 1.5));
});

/** Wall texture by map tile id: 1 sandstone, 2 wooden crate, 3 plaster. Unknown ids fall back to sandstone. */
const WALL_TEXTURES: Texture[] = [sandstone, sandstone, crate, plaster];

export function wallTexture(tile: number): Texture {
  return WALL_TEXTURES[tile] ?? sandstone;
}
