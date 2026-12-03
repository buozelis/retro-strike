import { describe, expect, it } from "vitest";
import { addMonster, primeGrenade, unarmored } from "./util";
import { MAX_HEALTH, MONSTER_BITE_DAMAGE, SPAWN_PROTECTION_TICKS } from "../src/constants";
import { parseMap } from "../src/map/map";
import { damagePlayer, isProtected, resolveShot } from "../src/sim/combat";
import { throwGrenade, updateGrenades } from "../src/sim/grenades";
import { updateMonsters } from "../src/sim/monsters";
import { addPlayer } from "../src/sim/players";
import { respawnPlayer } from "../src/sim/spawn";
import { createMatch, EventKind, type MatchState, type PlayerInput, type PlayerState } from "../src/sim/state";
import { step } from "../src/sim/step";

const ROOM = parseMap("room", [
  "############",
  "#>.........#",
  "#..........#",
  "#.........<#",
  "############",
]);

function setup(): { state: MatchState; a: PlayerState; b: PlayerState } {
  const state = createMatch(ROOM, 5);
  state.nextMonsterSpawnTick = Infinity;
  const a = unarmored(addPlayer(state, "a"));
  const b = unarmored(addPlayer(state, "b"));
  Object.assign(a, { x: 1.5, y: 1.5, yaw: 0 });
  Object.assign(b, { x: 6.5, y: 1.6, yaw: 0 });
  return { state, a, b };
}

const fire = (seq: number): PlayerInput => ({ seq, moveForward: 0, moveRight: 0, yaw: 0, fire: true, reload: false, throwGrenade: false, buy: 0 });

describe("spawn protection", () => {
  it("starts on join and lasts SPAWN_PROTECTION_TICKS", () => {
    const { state, b } = setup();
    expect(b.protectedUntilTick).toBe(SPAWN_PROTECTION_TICKS);
    state.tick = SPAWN_PROTECTION_TICKS - 1;
    expect(isProtected(state, b)).toBe(true);
    state.tick = SPAWN_PROTECTION_TICKS;
    expect(isProtected(state, b)).toBe(false);
  });

  it("ignores bullets, bites and grenades without a hit event", () => {
    const { state, a, b } = setup();
    resolveShot(state, a);
    addMonster(state, b.x + 0.5, b.y);
    updateMonsters(state);
    primeGrenade(state, a.id, b.x, b.y + 1);
    updateGrenades(state);
    damagePlayer(state, b, a.id, 500);
    expect(b.health).toBe(MAX_HEALTH);
    expect(b.life).toBe("alive");
    expect(state.events.filter((e) => e.kind === EventKind.Hit && e.b === b.id)).toEqual([]);
  });

  it("takes damage again once it runs out", () => {
    const { state, b } = setup();
    addMonster(state, b.x + 0.5, b.y);
    state.tick = SPAWN_PROTECTION_TICKS;
    updateMonsters(state);
    expect(b.health).toBe(MAX_HEALTH - MONSTER_BITE_DAMAGE);
  });

  it("ends when the player fires a shot, not on a trigger pull that does not fire", () => {
    const { state, a } = setup();
    state.tick = 10;
    a.reloadDoneTick = 50;
    step(state, new Map([[a.id, [fire(1)]]]));
    expect(a.protectedUntilTick).toBe(SPAWN_PROTECTION_TICKS);
    a.reloadDoneTick = null;
    step(state, new Map([[a.id, [fire(2)]]]));
    expect(a.protectedUntilTick).toBe(11);
    expect(isProtected(state, a)).toBe(false);
  });

  it("ends when the player throws a grenade", () => {
    const { state, a } = setup();
    state.tick = 20;
    expect(throwGrenade(state, a)).toBe(false);
    expect(isProtected(state, a)).toBe(true);
    a.grenades = 1;
    expect(throwGrenade(state, a)).toBe(true);
    expect(a.protectedUntilTick).toBe(20);
  });

  it("restarts on respawn, which also clears the streak and power-ups", () => {
    const { state, b } = setup();
    state.tick = 500;
    Object.assign(b, { life: "dead", health: 0, protectedUntilTick: 0, streak: 4, damageBoostUntilTick: 700, speedBoostUntilTick: 700 });
    respawnPlayer(state, b);
    expect(b.protectedUntilTick).toBe(500 + SPAWN_PROTECTION_TICKS);
    expect([b.streak, b.damageBoostUntilTick, b.speedBoostUntilTick]).toEqual([0, 0, 0]);
  });
});
