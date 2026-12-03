import { PowerupKind, tileAt, type MapDef, type SnapshotDrop } from "@rs/shared";
import { explosionProgress, type Explosion } from "../game/explosions";
import type { GrenadeView, MonsterView } from "../net/interpolation";
import { fillRect } from "./font";
import { pal, PALETTE32, Ramp } from "./palette";
import { SCREEN_W, type Renderer } from "./raycaster";

export const MINIMAP_SIZE = 56;
/** Pixels per tile; 56 px at 3 px/tile shows about 9 tiles in each direction. */
const SCALE = 3;
const LEFT = SCREEN_W - MINIMAP_SIZE - 4;
const TOP = 12;

const OUTSIDE = PALETTE32[pal(Ramp.Gray, 0)] as number;
const FLOOR = PALETTE32[pal(Ramp.Gray, 2)] as number;
const WALL = PALETTE32[pal(Ramp.Stone, 8)] as number;
const FRAME = PALETTE32[pal(Ramp.Gray, 6)] as number;
const SELF = PALETTE32[pal(Ramp.Yellow, 15)] as number;
const MONSTER = PALETTE32[pal(Ramp.Red, 13)] as number;
const DROP = PALETTE32[pal(Ramp.Olive, 13)] as number;
const ARMOR = PALETTE32[pal(Ramp.Blue, 13)] as number;
const GRENADE = PALETTE32[pal(Ramp.Gray, 15)] as number;
const BLAST = PALETTE32[pal(Ramp.Orange, 13)] as number;
const DAMAGE_POWERUP = PALETTE32[pal(Ramp.Purple, 14)] as number;
const SPEED_POWERUP = PALETTE32[pal(Ramp.Cyan, 14)] as number;

function dot(r: Renderer, wx: number, wy: number, cx: number, cy: number, color: number): void {
  const px = Math.round(LEFT + MINIMAP_SIZE / 2 + (wx - cx) * SCALE) - 1;
  const py = Math.round(TOP + MINIMAP_SIZE / 2 + (wy - cy) * SCALE) - 1;
  if (px < LEFT || py < TOP || px + 2 > LEFT + MINIMAP_SIZE || py + 2 > TOP + MINIMAP_SIZE) return;
  fillRect(r, px, py, 2, 2, color);
}

/**
 * North-up map centred on the local player: walls, the player's facing, monsters, money,
 * available armor and power-ups, live grenades, and blasts happening at render time `t`.
 * Other players are deliberately left out.
 */
export function drawMinimap(
  r: Renderer,
  map: MapDef,
  x: number,
  y: number,
  yaw: number,
  monsters: readonly MonsterView[],
  monsterCount: number,
  drops: readonly SnapshotDrop[],
  armorMask: number,
  grenades: readonly GrenadeView[] = [],
  grenadeCount = 0,
  explosions: readonly Explosion[] = [],
  t = 0,
  powerupMask = 0,
): void {
  const pixels = r.pixels;
  for (let py = 0; py < MINIMAP_SIZE; py++) {
    const ty = Math.floor(y + (py - MINIMAP_SIZE / 2) / SCALE);
    const row = (TOP + py) * SCREEN_W + LEFT;
    for (let px = 0; px < MINIMAP_SIZE; px++) {
      const tx = Math.floor(x + (px - MINIMAP_SIZE / 2) / SCALE);
      const inside = tx >= 0 && ty >= 0 && tx < map.width && ty < map.height;
      pixels[row + px] = !inside ? OUTSIDE : tileAt(map, tx, ty) === 0 ? FLOOR : WALL;
    }
  }
  fillRect(r, LEFT - 1, TOP - 1, MINIMAP_SIZE + 2, 1, FRAME);
  fillRect(r, LEFT - 1, TOP + MINIMAP_SIZE, MINIMAP_SIZE + 2, 1, FRAME);
  fillRect(r, LEFT - 1, TOP, 1, MINIMAP_SIZE, FRAME);
  fillRect(r, LEFT + MINIMAP_SIZE, TOP, 1, MINIMAP_SIZE, FRAME);

  map.armorSpawns.forEach((a, i) => {
    if (armorMask & (1 << i)) dot(r, a.x, a.y, x, y, ARMOR);
  });
  map.powerupSpawns.forEach((p, i) => {
    if (powerupMask & (1 << i)) dot(r, p.x, p.y, x, y, p.kind === PowerupKind.Damage ? DAMAGE_POWERUP : SPEED_POWERUP);
  });
  for (const d of drops) dot(r, d.x, d.y, x, y, DROP);
  for (let i = 0; i < monsterCount; i++) {
    const m = monsters[i] as MonsterView;
    dot(r, m.x, m.y, x, y, MONSTER);
  }
  for (let i = 0; i < grenadeCount; i++) {
    const g = grenades[i] as GrenadeView;
    dot(r, g.x, g.y, x, y, GRENADE);
  }
  for (const e of explosions) {
    if (explosionProgress(e, t) < 0) continue;
    dot(r, e.x - 0.34, e.y - 0.34, x, y, BLAST);
    dot(r, e.x + 0.34, e.y + 0.34, x, y, BLAST);
    dot(r, e.x - 0.34, e.y + 0.34, x, y, BLAST);
    dot(r, e.x + 0.34, e.y - 0.34, x, y, BLAST);
  }

  const cx = LEFT + MINIMAP_SIZE / 2;
  const cy = TOP + MINIMAP_SIZE / 2;
  fillRect(r, cx - 1, cy - 1, 2, 2, SELF);
  for (let k = 2; k <= 5; k++) fillRect(r, Math.round(cx + Math.cos(yaw) * k) - 1, Math.round(cy + Math.sin(yaw) * k) - 1, 1, 1, SELF);
}
