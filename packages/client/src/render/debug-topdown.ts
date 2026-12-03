import type { MapDef, SnapshotPlayer } from "@rs/shared";

const WALL_COLORS = ["#000", "#6a6a6a", "#8a4a2a", "#4a5a6a"];

/** Temporary top-down view used for the hosting smoke test (replaced by the raycaster). */
export function drawTopDown(
  ctx: CanvasRenderingContext2D,
  map: MapDef,
  players: readonly SnapshotPlayer[],
  localId: number | null,
): void {
  const { width, height } = ctx.canvas;
  const scale = Math.floor(Math.min(width / map.width, height / map.height));
  ctx.fillStyle = "#101010";
  ctx.fillRect(0, 0, width, height);

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const tile = map.tiles[y * map.width + x] as number;
      if (tile === 0) continue;
      ctx.fillStyle = WALL_COLORS[tile] ?? "#888";
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }

  for (const p of players) {
    if (!p.alive) continue;
    ctx.fillStyle = p.id === localId ? "#40e040" : "#e04040";
    ctx.fillRect(p.x * scale - 2, p.y * scale - 2, 4, 4);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath();
    ctx.moveTo(p.x * scale, p.y * scale);
    ctx.lineTo((p.x + Math.cos(p.yaw)) * scale, (p.y + Math.sin(p.yaw)) * scale);
    ctx.stroke();
  }
}
