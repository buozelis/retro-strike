import { tileAt, type MapDef } from "./map";

export interface RayHit {
  /** Ray parameter at the hit: hit point = origin + t * dir. */
  t: number;
  tile: number;
  /** 0 = crossed a vertical grid line (x side), 1 = horizontal (y side). */
  side: 0 | 1;
  tileX: number;
  tileY: number;
}

export function createRayHit(): RayHit {
  return { t: 0, tile: 0, side: 0, tileX: 0, tileY: 0 };
}

/**
 * DDA grid traversal. Returns true and fills `out` when a wall is hit with t <= maxT.
 * With a unit `dir`, t is the Euclidean distance; with a camera-plane ray, t is the
 * perpendicular distance used for rendering (no fish-eye).
 */
export function castRay(
  map: MapDef,
  ox: number,
  oy: number,
  dirX: number,
  dirY: number,
  maxT: number,
  out: RayHit,
): boolean {
  let tileX = Math.floor(ox);
  let tileY = Math.floor(oy);
  const deltaX = dirX === 0 ? Infinity : Math.abs(1 / dirX);
  const deltaY = dirY === 0 ? Infinity : Math.abs(1 / dirY);
  const stepX = dirX < 0 ? -1 : 1;
  const stepY = dirY < 0 ? -1 : 1;
  let sideX = dirX < 0 ? (ox - tileX) * deltaX : (tileX + 1 - ox) * deltaX;
  let sideY = dirY < 0 ? (oy - tileY) * deltaY : (tileY + 1 - oy) * deltaY;

  for (;;) {
    let t: number;
    let side: 0 | 1;
    if (sideX < sideY) {
      t = sideX;
      sideX += deltaX;
      tileX += stepX;
      side = 0;
    } else {
      t = sideY;
      sideY += deltaY;
      tileY += stepY;
      side = 1;
    }
    if (t > maxT) return false;
    const tile = tileAt(map, tileX, tileY);
    if (tile !== 0) {
      out.t = t;
      out.tile = tile;
      out.side = side;
      out.tileX = tileX;
      out.tileY = tileY;
      return true;
    }
  }
}

const scratchHit = createRayHit();

/** True when no wall lies strictly between the two points. */
export function hasLineOfSight(map: MapDef, ax: number, ay: number, bx: number, by: number): boolean {
  return !castRay(map, ax, ay, bx - ax, by - ay, 1, scratchHit);
}
