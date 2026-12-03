import { describe, expect, it } from "vitest";
import { MAGAZINE_SIZE, MAX_HEALTH } from "../src/constants";
import { parseMap } from "../src/map/map";
import { addPlayer } from "../src/sim/players";
import { chooseSpawnPoint, respawnPlayer } from "../src/sim/spawn";
import { createMatch, EventKind } from "../src/sim/state";

// Three spawns in a row: left (1.5), middle (5.5), right (9.5).
const LINE = parseMap("line", [
  "###########",
  "#>...>...<#",
  "###########",
]);

describe("chooseSpawnPoint", () => {
  it("picks the spawn farthest from the nearest living player", () => {
    const state = createMatch(LINE, 1);
    const a = addPlayer(state, "a")!;
    a.x = 1.5;
    a.y = 1.5;
    const b = addPlayer(state, "b")!;
    b.life = "dead";
    expect(chooseSpawnPoint(state, b.id).x).toBe(9.5);
  });

  it("ignores dead players and the player being spawned", () => {
    const state = createMatch(LINE, 1);
    const a = addPlayer(state, "a")!;
    a.x = 9.5;
    a.y = 1.5;
    const dead = addPlayer(state, "dead")!;
    dead.life = "dead";
    dead.x = 1.5;
    expect(chooseSpawnPoint(state, a.id)).toBeDefined();
    expect(chooseSpawnPoint(state, dead.id).x).toBe(1.5);
  });

  it("breaks ties with the match PRNG deterministically", () => {
    const pick = (seed: number) => {
      const state = createMatch(LINE, seed);
      return [0, 1, 2, 3, 4, 5].map(() => chooseSpawnPoint(state, 0).x);
    };
    expect(pick(42)).toEqual(pick(42));
    const all = new Set([1, 2, 3, 4, 5, 6, 7, 8].flatMap((s) => pick(s)));
    expect(all.size).toBe(3);
  });
});

describe("respawnPlayer", () => {
  it("restores health and ammo and emits a respawn event", () => {
    const state = createMatch(LINE, 1);
    const p = addPlayer(state, "p")!;
    p.life = "dead";
    p.health = 0;
    p.ammo = 3;
    p.respawnAtTick = 10;
    p.reloadDoneTick = 50;
    state.tick = 10;
    respawnPlayer(state, p);
    expect(p).toMatchObject({ life: "alive", health: MAX_HEALTH, ammo: MAGAZINE_SIZE, respawnAtTick: null, reloadDoneTick: null });
    expect(state.events).toEqual([{ kind: EventKind.Respawn, a: p.id, b: 0, value: 0 }]);
  });
});
