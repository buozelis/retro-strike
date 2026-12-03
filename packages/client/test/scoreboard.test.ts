import { MAX_PLAYERS, type SnapshotPlayer } from "@rs/shared";
import { describe, expect, it } from "vitest";
import { SCOREBOARD_ROWS, scoreboardBottom, scoreboardRows, sortScoreboard, withScores } from "../src/ui/scoreboard";

const p = (id: number, kills: number, deaths: number): SnapshotPlayer => ({
  id,
  x: 0,
  y: 0,
  yaw: 0,
  health: 100,
  alive: true,
  reloading: false,
  ammo: 30,
  kills,
  deaths,
  money: 0,
  weapon: 0,
  armor: 100,
  grenades: 0,
  protected: false,
  damageBoost: false,
  speedBoost: false,
  streak: 0,
});

describe("sortScoreboard", () => {
  it("sorts by kills descending, then deaths ascending, then id", () => {
    const sorted = sortScoreboard([p(1, 2, 5), p(2, 5, 1), p(3, 2, 1), p(4, 2, 1)]);
    expect(sorted.map((x) => x.id)).toEqual([2, 3, 4, 1]);
  });

  it("fits a full server above the HUD text", () => {
    const rows = scoreboardRows(Array.from({ length: MAX_PLAYERS }, (_, i) => p(i + 1, i, 0)), 1);
    expect(rows).toHaveLength(SCOREBOARD_ROWS);
    expect(scoreboardBottom(rows.length)).toBeLessThanOrEqual(160);
  });

  it("keeps the local player visible on the last row with their rank", () => {
    const players = Array.from({ length: 40 }, (_, i) => p(i + 1, 100 - i, 0));
    const rows = scoreboardRows(players, 30);
    expect(rows[SCOREBOARD_ROWS - 1]).toEqual({ id: 30, kills: 71, deaths: 0, rank: 30 });
    expect(scoreboardRows(players, 3)[2]!.id).toBe(3);
  });

  it("takes others' kills from the Scores message, own from the snapshot", () => {
    const scores = new Map([[1, { id: 1, kills: 9, deaths: 9 }], [2, { id: 2, kills: 4, deaths: 1 }]]);
    const merged = withScores([p(1, 10, 2), p(2, 0, 0), p(3, 0, 0)], scores, 1);
    expect(merged.map((x) => [x.kills, x.deaths])).toEqual([[10, 2], [4, 1], [0, 0]]);
  });
});
