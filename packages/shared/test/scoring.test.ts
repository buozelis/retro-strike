import { describe, expect, it } from "vitest";
import { exposed } from "./util";
import { ARENA } from "../src/map/arena";
import { resolveShot } from "../src/sim/combat";
import { addPlayer, removePlayer } from "../src/sim/players";
import { respawnPlayer } from "../src/sim/spawn";
import { createMatch, type MatchState, type PlayerState } from "../src/sim/state";

function killOnce(state: MatchState, killer: PlayerState, victim: PlayerState): void {
  if (victim.life === "dead") respawnPlayer(state, victim);
  victim.armor = 0;
  victim.protectedUntilTick = 0;
  Object.assign(killer, { x: 1.5, y: 1.5, yaw: 0 });
  Object.assign(victim, { x: 5.5, y: 1.6 });
  for (let i = 0; i < 4; i++) resolveShot(state, killer);
}

describe("scoring", () => {
  it("a kill increments killer kills and victim deaths", () => {
    const state = createMatch(ARENA, 1);
    const a = exposed(addPlayer(state, "a"));
    const b = exposed(addPlayer(state, "b"));
    killOnce(state, a, b);
    killOnce(state, a, b);
    expect([a.kills, a.deaths]).toEqual([2, 0]);
    expect([b.kills, b.deaths]).toEqual([0, 2]);
  });

  it("rejoining starts again at 0/0", () => {
    const state = createMatch(ARENA, 1);
    const a = exposed(addPlayer(state, "a"));
    const b = exposed(addPlayer(state, "b"));
    killOnce(state, a, b);
    removePlayer(state, b.id);
    const again = exposed(addPlayer(state, "b"));
    expect([again.kills, again.deaths]).toEqual([0, 0]);
    expect(again.id).not.toBe(b.id);
  });
});
