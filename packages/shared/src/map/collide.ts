import { tileAt, type MapDef } from "./map";

const EPSILON = 1e-6;

export interface Position {
  x: number;
  y: number;
}

/** True if a square of half-size `radius` centred at (x, y) overlaps any wall tile. */
export function boxHitsWall(map: MapDef, x: number, y: number, radius: number): boolean {
  const x0 = Math.floor(x - radius);
  const x1 = Math.floor(x + radius);
  const y0 = Math.floor(y - radius);
  const y1 = Math.floor(y + radius);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tileAt(map, tx, ty) !== 0) return true;
    }
  }
  return false;
}

/**
 * Moves `pos` by (dx, dy), resolving each axis separately so the body slides along walls.
 * Steps must be smaller than `radius` (true at MOVE_SPEED / TICK_RATE) to avoid tunnelling.
 */
export function slideMove(map: MapDef, pos: Position, dx: number, dy: number, radius: number): void {
  if (dx !== 0) {
    let nx = pos.x + dx;
    if (boxHitsWall(map, nx, pos.y, radius)) {
      nx = dx > 0 ? Math.floor(nx + radius) - radius - EPSILON : Math.floor(nx - radius) + 1 + radius + EPSILON;
      if (boxHitsWall(map, nx, pos.y, radius)) nx = pos.x;
    }
    pos.x = nx;
  }
  if (dy !== 0) {
    let ny = pos.y + dy;
    if (boxHitsWall(map, pos.x, ny, radius)) {
      ny = dy > 0 ? Math.floor(ny + radius) - radius - EPSILON : Math.floor(ny - radius) + 1 + radius + EPSILON;
      if (boxHitsWall(map, pos.x, ny, radius)) ny = pos.y;
    }
    pos.y = ny;
  }
}
