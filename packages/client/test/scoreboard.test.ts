import { MAX_PLAYERS, type SnapshotPlayer } from "@rs/shared";
import { describe, expect, it } from "vitest";
import { scoreboardBottom, sortScoreboard } from "../src/ui/scoreboard";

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
    expect(scoreboardBottom(MAX_PLAYERS)).toBeLessThanOrEqual(160);
  });
});
