import type { RemoteView } from "../net/interpolation";
import { lightForDistance, PALETTE32, SHADE, TRANSPARENT } from "./palette";
import { PLAYER_SPRITE, SPRITE_H, SPRITE_W, tintForPlayer } from "./player-sprite";
import { SCREEN_H, SCREEN_W, type Camera, type Renderer } from "./raycaster";

/** Player height relative to wall height. */
const PLAYER_HEIGHT = 0.9;
const NEAR_PLANE = 0.1;

const order: number[] = [];
const depths = new Float64Array(64);

/** Draws remote players as billboards, far to near, clipped by the wall depth buffer. */
export function drawPlayers(r: Renderer, cam: Camera, views: readonly RemoteView[], count: number): void {
  order.length = 0;
  for (let i = 0; i < count; i++) {
    const v = views[i] as RemoteView;
    if (!v.alive) continue;
    depths[i] = (v.x - cam.x) * r.dirX + (v.y - cam.y) * r.dirY;
    order.push(i);
  }
  order.sort((a, b) => (depths[b] as number) - (depths[a] as number));
  for (const i of order) drawPlayer(r, cam, views[i] as RemoteView);
}

function drawPlayer(r: Renderer, cam: Camera, v: RemoteView): void {
  const relX = v.x - cam.x;
  const relY = v.y - cam.y;
  const invDet = 1 / (r.planeX * r.dirY - r.dirX * r.planeY);
  const transformX = invDet * (r.dirY * relX - r.dirX * relY);
  const depth = invDet * (-r.planeY * relX + r.planeX * relY);
  if (depth < NEAR_PLANE) return;

  const screenX = (SCREEN_W / 2) * (1 + transformX / depth);
  const unit = SCREEN_H / depth;
  const heightPx = unit * PLAYER_HEIGHT;
  const widthPx = heightPx * (SPRITE_W / SPRITE_H);
  const bottom = SCREEN_H / 2 + unit / 2;
  const top = bottom - heightPx;
  const left = screenX - widthPx / 2;

  const x0 = Math.max(0, Math.ceil(left));
  const x1 = Math.min(SCREEN_W, Math.ceil(left + widthPx));
  const y0 = Math.max(0, Math.ceil(top));
  const y1 = Math.min(SCREEN_H, Math.ceil(bottom));
  const tint = tintForPlayer(v.id);
  const shadeBase = lightForDistance(depth) * 256;
  const pixels = r.pixels;

  for (let x = x0; x < x1; x++) {
    if (depth >= (r.depth[x] as number)) continue;
    const texX = Math.min(SPRITE_W - 1, Math.floor(((x - left) * SPRITE_W) / widthPx));
    const column = texX * SPRITE_H;
    for (let y = y0; y < y1; y++) {
      const texY = Math.min(SPRITE_H - 1, Math.floor(((y - top) * SPRITE_H) / heightPx));
      const c = PLAYER_SPRITE[column + texY] as number;
      if (c === TRANSPARENT) continue;
      pixels[y * SCREEN_W + x] = PALETTE32[SHADE[shadeBase + (tint[c] as number)] as number] as number;
    }
  }
}
