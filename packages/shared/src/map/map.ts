export interface SpawnPoint {
  x: number;
  y: number;
  yaw: number;
}

export interface MapDef {
  id: string;
  width: number;
  height: number;
  /** Row-major; 0 = floor, 1..9 = wall texture id. */
  tiles: Uint8Array;
  spawns: SpawnPoint[];
  monsterSpawns: { x: number; y: number }[];
  armorSpawns: { x: number; y: number }[];
  /** `kind` is a PowerupKind: 0 = double damage, 1 = speed. */
  powerupSpawns: { x: number; y: number; kind: number }[];
}

const SPAWN_YAW: Record<string, number> = {
  ">": 0,
  v: Math.PI / 2,
  "<": -Math.PI,
  "^": -Math.PI / 2,
};

/**
 * Parses an ASCII grid. `#` = wall texture 1, `1`-`9` = wall texture id, `.` = floor,
 * `>` `v` `<` `^` = floor with a spawn point facing that direction, `m` = floor with a monster
 * spawn point, `a` = floor with an armor pickup, `d` / `s` = floor with a double-damage / speed
 * power-up.
 */
export function parseMap(id: string, rows: readonly string[]): MapDef {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  if (height === 0 || width === 0) throw new Error(`map ${id}: empty`);

  const tiles = new Uint8Array(width * height);
  const spawns: SpawnPoint[] = [];
  const monsterSpawns: { x: number; y: number }[] = [];
  const armorSpawns: { x: number; y: number }[] = [];
  const powerupSpawns: { x: number; y: number; kind: number }[] = [];

  rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`map ${id}: row ${y} has length ${row.length}`);
    for (let x = 0; x < width; x++) {
      const ch = row[x] as string;
      const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      let tile: number;
      if (ch === "#") tile = 1;
      else if (ch >= "1" && ch <= "9") tile = ch.charCodeAt(0) - 48;
      else if (ch === ".") tile = 0;
      else if (ch === "m") {
        tile = 0;
        monsterSpawns.push({ x: x + 0.5, y: y + 0.5 });
      } else if (ch === "a") {
        tile = 0;
        armorSpawns.push({ x: x + 0.5, y: y + 0.5 });
      } else if (ch === "d" || ch === "s") {
        tile = 0;
        powerupSpawns.push({ x: x + 0.5, y: y + 0.5, kind: ch === "d" ? 0 : 1 });
      } else if (ch in SPAWN_YAW) {
        tile = 0;
        spawns.push({ x: x + 0.5, y: y + 0.5, yaw: SPAWN_YAW[ch] as number });
      } else throw new Error(`map ${id}: unknown tile '${ch}' at ${x},${y}`);
      if (edge && tile === 0) throw new Error(`map ${id}: open edge at ${x},${y}`);
      tiles[y * width + x] = tile;
    }
  });

  if (armorSpawns.length > 16) throw new Error(`map ${id}: more than 16 armor pickups`);
  if (powerupSpawns.length > 8) throw new Error(`map ${id}: more than 8 power-ups`);
  return { id, width, height, tiles, spawns, monsterSpawns, armorSpawns, powerupSpawns };
}

/** Tile id at integer tile coordinates; outside the map counts as wall. */
export function tileAt(map: MapDef, tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return 1;
  return map.tiles[ty * map.width + tx] as number;
}

export function isSolidAt(map: MapDef, x: number, y: number): boolean {
  return tileAt(map, Math.floor(x), Math.floor(y)) !== 0;
}
