// Fixed 256-colour palette: 16 ramps × 16 shades (index = ramp * 16 + shade, shade 15 brightest).
// All art is authored as palette indices; distance shading remaps indices via shade tables.

export const Ramp = {
  Gray: 0,
  Brown: 1,
  Red: 2,
  Green: 3,
  Blue: 4,
  Skin: 5,
  Orange: 6,
  Yellow: 7,
  Olive: 8,
  Purple: 9,
  Cyan: 10,
  Stone: 11,
  Brick: 12,
  Metal: 13,
  Floor: 14,
  Pink: 15,
} as const;

const RAMP_COLORS: readonly [number, number, number][] = [
  [255, 255, 255],
  [170, 110, 60],
  [230, 40, 30],
  [80, 200, 70],
  [70, 110, 240],
  [240, 190, 150],
  [255, 140, 30],
  [255, 230, 60],
  [140, 150, 70],
  [180, 80, 220],
  [60, 220, 220],
  [170, 165, 155],
  [190, 90, 60],
  [140, 160, 190],
  [160, 120, 80],
  [255, 120, 200],
];

export const LIGHT_LEVELS = 32;
/** Never drawn; marks transparent sprite pixels. */
export const TRANSPARENT = 255;

export function pal(ramp: number, shade: number): number {
  return ramp * 16 + Math.max(0, Math.min(15, shade));
}

const rgb = new Uint8Array(256 * 3);
for (let ramp = 0; ramp < 16; ramp++) {
  const base = RAMP_COLORS[ramp] as [number, number, number];
  for (let shade = 0; shade < 16; shade++) {
    const k = (shade + 1) / 16;
    const i = (ramp * 16 + shade) * 3;
    rgb[i] = Math.round(base[0] * k);
    rgb[i + 1] = Math.round(base[1] * k);
    rgb[i + 2] = Math.round(base[2] * k);
  }
}

/** Palette as 32-bit pixels for an ImageData Uint32 view (little-endian ABGR). */
export const PALETTE32 = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  PALETTE32[i] = (0xff << 24) | ((rgb[i * 3 + 2] as number) << 16) | ((rgb[i * 3 + 1] as number) << 8) | (rgb[i * 3] as number);
}

function nearestIndex(r: number, g: number, b: number): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < 255; i++) {
    const dr = (rgb[i * 3] as number) - r;
    const dg = (rgb[i * 3 + 1] as number) - g;
    const db = (rgb[i * 3 + 2] as number) - b;
    const d = dr * dr + dg * dg + db * db;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

/** SHADE[level * 256 + index]: index darkened to light level (0 = full bright). */
export const SHADE = new Uint8Array(LIGHT_LEVELS * 256);
for (let level = 0; level < LIGHT_LEVELS; level++) {
  const k = 1 - (level / LIGHT_LEVELS) * 0.92;
  for (let i = 0; i < 256; i++) {
    SHADE[level * 256 + i] =
      level === 0 ? i : nearestIndex((rgb[i * 3] as number) * k, (rgb[i * 3 + 1] as number) * k, (rgb[i * 3 + 2] as number) * k);
  }
}

/** Light level for a distance in map units. */
export function lightForDistance(distance: number): number {
  return Math.min(LIGHT_LEVELS - 1, Math.floor(distance * 2.2));
}
