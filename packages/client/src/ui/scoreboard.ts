import type { ScoreEntry, SnapshotPlayer } from "@rs/shared";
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
/** Rows shown; with more players the local player keeps the last row when outside the top. */
export const SCOREBOARD_ROWS = 16;

/** Kills descending, then deaths ascending, then id for a stable order. */
export function sortScoreboard(players: readonly SnapshotPlayer[]): SnapshotPlayer[] {
  return [...players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);
}

export interface ScoreRow {
  id: number;
  kills: number;
  deaths: number;
  rank: number;
}

/**
 * Others' kills and deaths come from the once-a-second Scores message; the local player's own
 * numbers from the latest snapshot are fresher.
 */
export function withScores(players: readonly SnapshotPlayer[], scores: ReadonlyMap<number, ScoreEntry>, localId: number | null): SnapshotPlayer[] {
  return players.map((p) => {
    const s = scores.get(p.id);
    return p.id === localId || !s ? p : { ...p, kills: s.kills, deaths: s.deaths };
  });
}

/** The top SCOREBOARD_ROWS, with the local player replacing the last row when ranked lower. */
export function scoreboardRows(players: readonly SnapshotPlayer[], localId: number | null): ScoreRow[] {
  const sorted = sortScoreboard(players).map((p, i) => ({ id: p.id, kills: p.kills, deaths: p.deaths, rank: i + 1 }));
  const rows = sorted.slice(0, SCOREBOARD_ROWS);
  const self = sorted.find((p) => p.id === localId);
  if (self && self.rank > SCOREBOARD_ROWS) rows[SCOREBOARD_ROWS - 1] = self;
  return rows;
}

/** Bottom edge of the panel for `count` rows; must stay above the HUD text and tip bar. */
export function scoreboardBottom(count: number): number {
  return TOP + PAD * 2 + ROW_H * (count + 1);
}

/** Drawn while Tab is held. Names come from the roster and are drawn as pixels only. */
export function drawScoreboard(r: Renderer, players: readonly SnapshotPlayer[], names: ReadonlyMap<number, string>, localId: number | null): void {
  const rows = scoreboardRows(players, localId);
  const x = (SCREEN_W - WIDTH) / 2;
  const y = TOP;
  fillRect(r, x, y, WIDTH, scoreboardBottom(rows.length) - y, BACKGROUND);
  drawText(r, `${players.length} PLAYERS`, x + 6, y + PAD, HEADER);
  drawText(r, "KILLS", x + 130, y + PAD, HEADER);
  drawText(r, "DEATHS", x + 165, y + PAD, HEADER);
  rows.forEach((p, i) => {
    const rowY = y + PAD + ROW_H * (i + 1);
    const color = p.id === localId ? SELF : ROW;
    drawText(r, `${p.rank}. ${names.get(p.id) ?? `#${p.id}`}`, x + 6, rowY, color);
    drawText(r, String(p.kills), x + 138, rowY, color);
    drawText(r, String(p.deaths), x + 175, rowY, color);
  });
}
