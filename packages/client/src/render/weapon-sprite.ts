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

const SMG = [
  "......................",
  "......................",
  "......................",
  "......................",
  "..........kk..........",
  ".........kwwk.........",
  ".........kWwk.........",
  "........kkWwkk........",
  "........kWWwwk........",
  ".......kkWWwwkk.......",
  ".......kWWWwwwk.......",
  "......kkWWWwwwkk......",
  "......kWWkkkkwwk......",
  ".....kssWkWWkwssk.....",
  "....ksssWkWWkwsssk....",
  "....kssskkWWkksssk....",
  "...kssssk.kk.kssssk...",
  "...kSsssk....kSsssk...",
  "..kSSssk......kSSssk..",
  "..kSSssk......kSSssk..",
];

const SHOTGUN = [
  "......................",
  "........kkkkkk........",
  "........kwwkwwk.......",
  "........kWwkWwk.......",
  "........kWwkWwk.......",
  "........kWwkWwk.......",
  "........kWwkWwk.......",
  ".......kkWwkWwkk......",
  ".......kBBBBBBBk......",
  ".......kbbbbbbbk......",
  ".......kBBBBBBBk......",
  "......kkWwkkWwkkk.....",
  "......kbWWwwwwWbk.....",
  ".....kbbbWWwwWbbbk....",
  "....kssbbbbbbbbbssk...",
  "....ksssbbbbbbbsssk...",
  "...kssssskkkkkssssk...",
  "...kSsssk.....kSsssk..",
  "..kSSssk.......kSSssk.",
  "..kSSssk.......kSSssk.",
];

const HEAVY = [
  ".........kkkk.........",
  "........kWwwWk........",
  "........kkkkkk........",
  "..........kk..........",
  ".........kwwk.........",
  ".........kWwk.........",
  ".........kWwk.........",
  ".........kWwk.........",
  "........kkWwkk........",
  "........kWWwwk........",
  ".......kkkkkkkk.......",
  ".......kWwwwwwWk......",
  "......kkkkkkkkkk......",
  ".....kBBBWWwwBBBk.....",
  ".....kBBBBBBBBBBk.....",
  "....kssBBBBBBBBssk....",
  "....ksssBBBBBBsssk....",
  "...kssssskkkkssssk....",
  "..kSSssk......kSSssk..",
  "..kSSssk......kSSssk..",
];

const SNIPER = [
  "..........kk..........",
  ".........kwwk.........",
  ".........kWwk.........",
  ".........kWwk.........",
  ".........kWwk.........",
  "........kkWwkk........",
  ".......kkcccckk.......",
  ".......kwwwwwwk.......",
  ".......kWWWWWWk.......",
  ".......kkkkkkkk.......",
  "........kkWwkk........",
  "........kBWwBk........",
  ".......kbbWwbbk.......",
  "......kbbbWwbbbk......",
  ".....kbbbbBBbbbbk.....",
  ".....kbbbbbbbbbbk.....",
  "....kssbbbbbbbbssk....",
  "....ksssbkkkkbsssk....",
  "...kSsssk....kSsssk...",
  "..kSSssk......kSSssk..",
];

// HUD grenade counter icon.
const GRENADE_ICON = [
  ".kk..",
  "..wk.",
  ".kgk.",
  "kgGgk",
  "kGgGk",
  "kgGgk",
  ".kkk.",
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
  c: pal(Ramp.Cyan, 12),
  g: pal(Ramp.Olive, 9),
  G: pal(Ramp.Olive, 5),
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
/** First-person view per gun id (rifle, SMG, shotgun, heavy rifle, sniper). */
export const GUN_SPRITES: readonly Bitmap[] = [GUN_SPRITE, bitmap(SMG), bitmap(SHOTGUN), bitmap(HEAVY), bitmap(SNIPER)];
export const GRENADE_ICON_SPRITE = bitmap(GRENADE_ICON);
export const FLASH_SPRITE = bitmap(FLASH);
