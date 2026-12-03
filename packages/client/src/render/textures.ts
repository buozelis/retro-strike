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

const stone = make((x, y) => {
  const row = Math.floor(y / 16);
  const bx = x + (row % 2) * 8;
  const block = Math.floor(bx / 16) + row * 7;
  if (y % 16 === 0 || bx % 16 === 0) return pal(Ramp.Stone, 3);
  const shade = 8 + Math.floor(noise(block, row, 1) * 3) + Math.floor(noise(x, y, 2) * 3) - (y % 16 === 15 ? 2 : 0);
  return pal(Ramp.Stone, shade);
});

const brick = make((x, y) => {
  const row = Math.floor(y / 8);
  const bx = x + (row % 2) * 8;
  if (y % 8 === 0 || bx % 16 === 0) return pal(Ramp.Gray, 5);
  const brickId = Math.floor(bx / 16) * 31 + row;
  return pal(Ramp.Brick, 8 + Math.floor(noise(brickId, 0, 3) * 4) + Math.floor(noise(x, y, 4) * 2) - (y % 8 === 7 ? 2 : 0));
});

const metal = make((x, y) => {
  const px = x % 32;
  const py = y % 32;
  const rivet = (px === 4 || px === 27) && (py === 4 || py === 27);
  if (rivet) return pal(Ramp.Metal, 15);
  if (px === 0 || py === 0) return pal(Ramp.Metal, 13);
  if (px === 31 || py === 31) return pal(Ramp.Metal, 4);
  return pal(Ramp.Metal, 8 + Math.floor(noise(x >> 2, y, 5) * 2));
});

export const FLOOR_TEXTURE = make((x, y) => {
  if (x % 32 === 0 || y % 32 === 0) return pal(Ramp.Floor, 4);
  return pal(Ramp.Floor, 7 + Math.floor(noise(x, y, 6) * 3) + Math.floor(noise(x >> 3, y >> 3, 7) * 2));
});

export const CEILING_TEXTURE = make((x, y) => {
  if (x % 16 === 0 || y % 16 === 0) return pal(Ramp.Gray, 3);
  return pal(Ramp.Gray, 5 + Math.floor(noise(x, y, 8) * 2));
});

/** Wall texture by map tile id (1-based); unknown ids fall back to stone. */
const WALL_TEXTURES: Texture[] = [stone, stone, brick, metal];

export function wallTexture(tile: number): Texture {
  return WALL_TEXTURES[tile] ?? stone;
}
