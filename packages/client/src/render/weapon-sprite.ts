import { pal, Ramp, TRANSPARENT } from "./palette";

// Original first-person rifle (see ASSETS.md), drawn at the bottom centre of the screen.
const GUN = [
  "..........kk..........",
  ".........kwwk.........",
  ".........kwwk.........",
  ".........kWwk.........",
  ".........kWwk.........",
  "........kkWwkk........",
  "........kWWwwk........",
  "........kWWwwk........",
  ".......kkWWwwkk.......",
  ".......kbWWwwbk.......",
  "......kbbWWwwbbk......",
  "......kbbbWwbbbk......",
  ".....kbbbbbbbbbbk.....",
  ".....kbbbBBBBbbbk.....",
  "....kssbbBBBBbbssk....",
  "....ksssbbbbbbsssk....",
  "...kssssskkkkssssk....",
  "...kSsssk....kSsssk...",
  "..kSSssk......kSSssk..",
  "..kSSssk......kSSssk..",
];

const FLASH = [
  "....y..y....",
  ".y..yyyy..y.",
  "..yyYYYYyy..",
  ".yyYYwwYYyy.",
  "yyYYwwwwYYyy",
  ".yyYYwwYYyy.",
  "..yyYYYYyy..",
  ".y..yyyy..y.",
];

const COLORS: Record<string, number> = {
  ".": TRANSPARENT,
  k: pal(Ramp.Gray, 1),
  w: pal(Ramp.Metal, 11),
  W: pal(Ramp.Metal, 7),
  b: pal(Ramp.Brown, 6),
  B: pal(Ramp.Brown, 3),
  s: pal(Ramp.Skin, 12),
  S: pal(Ramp.Skin, 8),
  y: pal(Ramp.Orange, 13),
  Y: pal(Ramp.Yellow, 14),
};

export interface Bitmap {
  width: number;
  height: number;
  /** Row-major palette indices. */
  data: Uint8Array;
}

function bitmap(rows: string[]): Bitmap {
  const width = rows[0]?.length ?? 0;
  const data = new Uint8Array(width * rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) data[y * width + x] = COLORS[row[x] as string] ?? TRANSPARENT;
  });
  return { width, height: rows.length, data };
}

export const GUN_SPRITE = bitmap(GUN);
export const FLASH_SPRITE = bitmap(FLASH);
