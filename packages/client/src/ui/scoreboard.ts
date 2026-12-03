import type { SnapshotPlayer } from "@rs/shared";
import { CHAR_H, drawText, fillRect } from "../render/font";
import { pal, PALETTE32, Ramp } from "../render/palette";
import { SCREEN_W, type Renderer } from "../render/raycaster";

const ROW_H = CHAR_H + 3;
const WIDTH = 200;
const BACKGROUND = PALETTE32[pal(Ramp.Gray, 2)] as number;
const HEADER = pal(Ramp.Yellow, 14);
const ROW = pal(Ramp.Gray, 14);
const SELF = pal(Ramp.Green, 13);

/** Kills descending, then deaths ascending, then id for a stable order. */
export function sortScoreboard(players: readonly SnapshotPlayer[]): SnapshotPlayer[] {
  return [...players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);
}

/** Drawn while Tab is held. Names come from the roster and are drawn as pixels only. */
export function drawScoreboard(r: Renderer, players: readonly SnapshotPlayer[], names: ReadonlyMap<number, string>, localId: number | null): void {
  const rows = sortScoreboard(players);
  const x = (SCREEN_W - WIDTH) / 2;
  const y = 30;
  fillRect(r, x, y, WIDTH, ROW_H * (rows.length + 2), BACKGROUND);
  drawText(r, "NAME", x + 6, y + 4, HEADER);
  drawText(r, "KILLS", x + 130, y + 4, HEADER);
  drawText(r, "DEATHS", x + 165, y + 4, HEADER);
  rows.forEach((p, i) => {
    const rowY = y + 4 + ROW_H * (i + 1);
    const color = p.id === localId ? SELF : ROW;
    drawText(r, names.get(p.id) ?? `#${p.id}`, x + 6, rowY, color);
    drawText(r, String(p.kills), x + 138, rowY, color);
    drawText(r, String(p.deaths), x + 175, rowY, color);
  });
}
