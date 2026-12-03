import type { SnapshotPlayer } from "@rs/shared";
import { CHAR_H, drawText, fillRect } from "../render/font";
import { pal, PALETTE32, Ramp } from "../render/palette";
import { SCREEN_W, type Renderer } from "../render/raycaster";

const ROW_H = CHAR_H + 2;
const WIDTH = 200;
const TOP = 8;
const PAD = 4;
const BACKGROUND = PALETTE32[pal(Ramp.Gray, 2)] as number;
const HEADER = pal(Ramp.Yellow, 14);
const ROW = pal(Ramp.Gray, 14);
const SELF = pal(Ramp.Green, 13);

/** Kills descending, then deaths ascending, then id for a stable order. */
export function sortScoreboard(players: readonly SnapshotPlayer[]): SnapshotPlayer[] {
  return [...players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);
}

/** Bottom edge of the panel for `count` rows; must stay above the HUD text and tip bar. */
export function scoreboardBottom(count: number): number {
  return TOP + PAD * 2 + ROW_H * (count + 1);
}

/** Drawn while Tab is held. Names come from the roster and are drawn as pixels only. */
export function drawScoreboard(r: Renderer, players: readonly SnapshotPlayer[], names: ReadonlyMap<number, string>, localId: number | null): void {
  const rows = sortScoreboard(players);
  const x = (SCREEN_W - WIDTH) / 2;
  const y = TOP;
  fillRect(r, x, y, WIDTH, scoreboardBottom(rows.length) - y, BACKGROUND);
  drawText(r, "NAME", x + 6, y + PAD, HEADER);
  drawText(r, "KILLS", x + 130, y + PAD, HEADER);
  drawText(r, "DEATHS", x + 165, y + PAD, HEADER);
  rows.forEach((p, i) => {
    const rowY = y + PAD + ROW_H * (i + 1);
    const color = p.id === localId ? SELF : ROW;
    drawText(r, names.get(p.id) ?? `#${p.id}`, x + 6, rowY, color);
    drawText(r, String(p.kills), x + 138, rowY, color);
    drawText(r, String(p.deaths), x + 175, rowY, color);
  });
}
