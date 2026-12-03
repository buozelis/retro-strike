import { lightForDistance, PALETTE32, SHADE, TRANSPARENT } from "./palette";
import { SCREEN_H, SCREEN_W, type Camera, type Renderer } from "./raycaster";
import type { SpriteDef } from "./sprite-def";

const NEAR_PLANE = 0.1;

/** Palette translation that changes nothing, for untinted sprites. */
export const NO_TINT = Uint8Array.from({ length: 256 }, (_, i) => i);

export interface Billboard {
  x: number;
  y: number;
  def: SpriteDef;
  tint: Uint8Array;
}

const order: number[] = [];
let depths = new Float64Array(64);

/** Draws billboards standing on the floor, far to near, clipped by the wall depth buffer. */
export function drawBillboards(r: Renderer, cam: Camera, items: readonly Billboard[], count: number): void {
  if (depths.length < count) depths = new Float64Array(count * 2);
  order.length = 0;
  for (let i = 0; i < count; i++) {
    const b = items[i] as Billboard;
    depths[i] = (b.x - cam.x) * r.dirX + (b.y - cam.y) * r.dirY;
    order.push(i);
  }
  order.sort((a, b) => (depths[b] as number) - (depths[a] as number));
  for (const i of order) drawBillboard(r, cam, items[i] as Billboard);
}

function drawBillboard(r: Renderer, cam: Camera, b: Billboard): void {
  const relX = b.x - cam.x;
  const relY = b.y - cam.y;
  const invDet = 1 / (r.planeX * r.dirY - r.dirX * r.planeY);
  const transformX = invDet * (r.dirY * relX - r.dirX * relY);
  const depth = invDet * (-r.planeY * relX + r.planeX * relY);
  if (depth < NEAR_PLANE) return;

  const def = b.def;
  const screenX = (SCREEN_W / 2) * (1 + transformX / depth);
  const unit = SCREEN_H / depth;
  const heightPx = unit * def.worldHeight;
  const widthPx = heightPx * (def.width / def.height);
  const bottom = SCREEN_H / 2 + unit / 2;
  const top = bottom - heightPx;
  const left = screenX - widthPx / 2;

  const x0 = Math.max(0, Math.ceil(left));
  const x1 = Math.min(SCREEN_W, Math.ceil(left + widthPx));
  const y0 = Math.max(0, Math.ceil(top));
  const y1 = Math.min(SCREEN_H, Math.ceil(bottom));
  const tint = b.tint;
  const shadeBase = lightForDistance(depth) * 256;
  const pixels = r.pixels;

  for (let x = x0; x < x1; x++) {
    if (depth >= (r.depth[x] as number)) continue;
    const texX = Math.min(def.width - 1, Math.floor(((x - left) * def.width) / widthPx));
    const column = texX * def.height;
    for (let y = y0; y < y1; y++) {
      const texY = Math.min(def.height - 1, Math.floor(((y - top) * def.height) / heightPx));
      const c = def.data[column + texY] as number;
      if (c === TRANSPARENT) continue;
      pixels[y * SCREEN_W + x] = PALETTE32[SHADE[shadeBase + (tint[c] as number)] as number] as number;
    }
  }
}
