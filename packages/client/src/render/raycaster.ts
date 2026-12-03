import { castRay, createRayHit, tileAt, type MapDef } from "@rs/shared";
import { lightForDistance, PALETTE32, SHADE } from "./palette";
import { CEILING_TEXTURE, FLOOR_TEXTURE, TEX_SIZE, wallTexture } from "./textures";

export const SCREEN_W = 320;
export const SCREEN_H = 200;
/** tan(FOV / 2); 0.66 ≈ 66° horizontal field of view. */
const PLANE_SCALE = 0.66;
const MAX_VIEW_DISTANCE = 64;
const TEX_MASK = TEX_SIZE - 1;

export interface Camera {
  x: number;
  y: number;
  yaw: number;
}

/** Everything is allocated once; rendering a frame allocates nothing. */
export interface Renderer {
  image: ImageData;
  pixels: Uint32Array;
  /** Perpendicular wall distance per screen column, for sprite occlusion. */
  depth: Float32Array;
  dirX: number;
  dirY: number;
  planeX: number;
  planeY: number;
}

export function createRenderer(): Renderer {
  const image = new ImageData(SCREEN_W, SCREEN_H);
  return {
    image,
    pixels: new Uint32Array(image.data.buffer),
    depth: new Float32Array(SCREEN_W),
    dirX: 1,
    dirY: 0,
    planeX: 0,
    planeY: PLANE_SCALE,
  };
}

const hit = createRayHit();

function drawFloorAndCeiling(r: Renderer, cam: Camera): void {
  const half = SCREEN_H / 2;
  const leftX = r.dirX - r.planeX;
  const leftY = r.dirY - r.planeY;
  const rightX = r.dirX + r.planeX;
  const rightY = r.dirY + r.planeY;
  const pixels = r.pixels;

  for (let y = half; y < SCREEN_H; y++) {
    const rowDistance = half / (y - half + 0.5);
    const stepX = (rowDistance * (rightX - leftX)) / SCREEN_W;
    const stepY = (rowDistance * (rightY - leftY)) / SCREEN_W;
    let fx = cam.x + rowDistance * leftX;
    let fy = cam.y + rowDistance * leftY;
    const shadeBase = lightForDistance(rowDistance) * 256;
    const floorRow = y * SCREEN_W;
    const ceilRow = (SCREEN_H - 1 - y) * SCREEN_W;

    for (let x = 0; x < SCREEN_W; x++) {
      const tx = Math.floor(TEX_SIZE * fx) & TEX_MASK;
      const ty = Math.floor(TEX_SIZE * fy) & TEX_MASK;
      const t = ty * TEX_SIZE + tx;
      pixels[floorRow + x] = PALETTE32[SHADE[shadeBase + (FLOOR_TEXTURE[t] as number)] as number] as number;
      pixels[ceilRow + x] = PALETTE32[SHADE[shadeBase + (CEILING_TEXTURE[t] as number)] as number] as number;
      fx += stepX;
      fy += stepY;
    }
  }
}

function drawWalls(r: Renderer, map: MapDef, cam: Camera): void {
  const pixels = r.pixels;
  for (let x = 0; x < SCREEN_W; x++) {
    const cameraX = (2 * x) / SCREEN_W - 1;
    const rayX = r.dirX + r.planeX * cameraX;
    const rayY = r.dirY + r.planeY * cameraX;
    if (!castRay(map, cam.x, cam.y, rayX, rayY, MAX_VIEW_DISTANCE, hit)) {
      r.depth[x] = MAX_VIEW_DISTANCE;
      continue;
    }
    const dist = Math.max(hit.t, 0.0001);
    r.depth[x] = dist;

    let wallU = hit.side === 0 ? cam.y + dist * rayY : cam.x + dist * rayX;
    wallU -= Math.floor(wallU);
    let texX = Math.floor(wallU * TEX_SIZE);
    if ((hit.side === 0 && rayX < 0) || (hit.side === 1 && rayY > 0)) texX = TEX_MASK - texX;

    const lineHeight = SCREEN_H / dist;
    const top = SCREEN_H / 2 - lineHeight / 2;
    const y0 = Math.max(0, Math.ceil(top));
    const y1 = Math.min(SCREEN_H, Math.ceil(top + lineHeight));
    const texStep = TEX_SIZE / lineHeight;
    let texPos = (y0 - top) * texStep;
    const level = Math.min(31, lightForDistance(dist) + hit.side * 2);
    const shadeBase = level * 256;
    const tex = wallTexture(tileAt(map, hit.tileX, hit.tileY));

    for (let y = y0; y < y1; y++) {
      const texY = Math.floor(texPos) & TEX_MASK;
      texPos += texStep;
      pixels[y * SCREEN_W + x] = PALETTE32[SHADE[shadeBase + (tex[texY * TEX_SIZE + texX] as number)] as number] as number;
    }
  }
}

/** Renders walls, floor and ceiling for `cam` into the renderer's pixel buffer. */
export function renderScene(r: Renderer, map: MapDef, cam: Camera): void {
  const cos = Math.cos(cam.yaw);
  const sin = Math.sin(cam.yaw);
  r.dirX = cos;
  r.dirY = sin;
  // Plane points to the camera's right: (-sin, cos) in y-down map coordinates.
  r.planeX = -sin * PLANE_SCALE;
  r.planeY = cos * PLANE_SCALE;
  drawFloorAndCeiling(r, cam);
  drawWalls(r, map, cam);
}
