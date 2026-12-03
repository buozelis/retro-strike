import { describe, expect, it } from "vitest";
import { unarmored } from "./util";
import {
  MAX_HEALTH,
  MONSTER_BITE_DAMAGE,
  MONSTER_BITE_TICKS,
  MONSTER_HEALTH,
  MONSTER_ID_BASE,
  MONSTER_RADIUS,
  MONSTER_SPAWN_TICKS,
  MONSTER_TARGET_COUNT,
  RESPAWN_TICKS,
} from "../src/constants";
import { boxHitsWall } from "../src/map/collide";
import { parseMap } from "../src/map/map";
import { spawnMonsters, updateMonsters } from "../src/sim/monsters";
import { addPlayer } from "../src/sim/players";
import { createMatch, EventKind, type MatchState, type MonsterState, type PlayerState } from "../src/sim/state";
import { step } from "../src/sim/step";

// A long hall; the player spawns on the left, monster spawns are near (x=3) and far (x=18).
// The wall stub at x=10 hides the far spawn from the left half.
const HALL = parseMap("hall", [
  "######################",
  "#>.m.....#........m..#",
  "#.......#..m.........#",
  "#....................#",
  "######################",
]);

function setup(): { state: MatchState; player: PlayerState } {
  const state = createMatch(HALL, 3);
  const player = unarmored(addPlayer(state, "p"));
  player.x = 1.5;
  player.y = 1.5;
  return { state, player };
}

function monster(state: MatchState, x: number, y: number): MonsterState {
  const m: MonsterState = {
    id: state.nextMonsterId++,
    kind: 0,
    x,
    y,
    heading: 0,
    health: MONSTER_HEALTH,
    targetId: 0,
    nextThinkTick: state.tick,
    nextBiteTick: state.tick,
  };
  state.monsters.push(m);
  return m;
}

const run = (state: MatchState, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(state, new Map());
};

describe("monster spawning", () => {
  it("spawns nothing without players", () => {
    const state = createMatch(HALL, 3);
    run(state, MONSTER_SPAWN_TICKS * 3);
    expect(state.monsters).toHaveLength(0);
  });

  it("spawns one per interval, only far away and out of sight, with ids from MONSTER_ID_BASE", () => {
    const { state, player } = setup();
    player.x = 2.5;
    player.y = 3.5;
    spawnMonsters(state);
    expect(state.monsters).toHaveLength(1);
    expect(state.monsters[0]).toMatchObject({ id: MONSTER_ID_BASE, x: 18.5, y: 1.5, health: MONSTER_HEALTH });
    spawnMonsters(state);
    expect(state.monsters).toHaveLength(1);
  });

  it("skips the turn when every spawn point is too close or visible", () => {
    // One spawn point far but in plain sight, one hidden but close.
    const state = createMatch(parseMap("t", ["###########", "#>......m.#", "#.##......#", "#m#.......#", "###########"]), 3);
    addPlayer(state, "p");
    spawnMonsters(state);
    expect(state.monsters).toHaveLength(0);
    expect(state.nextMonsterSpawnTick).toBe(MONSTER_SPAWN_TICKS);
  });

  it("never keeps more than MONSTER_TARGET_COUNT alive", () => {
    const { state } = setup();
    for (let i = 0; i < 10; i++) monster(state, 18.5, 3.5);
    state.monsters.length = MONSTER_TARGET_COUNT;
    spawnMonsters(state);
    expect(state.monsters).toHaveLength(MONSTER_TARGET_COUNT);
  });
});

describe("monster behaviour", () => {
  it("chases a visible player and bites for 5 every 15 ticks", () => {
    const { state, player } = setup();
    state.nextMonsterSpawnTick = Infinity;
    const m = monster(state, 6.5, 1.5);
    run(state, 90);
    expect(m.targetId).toBe(player.id);
    expect(Math.hypot(m.x - player.x, m.y - player.y)).toBeLessThanOrEqual(0.8 + 0.07);
    const before = player.health;
    run(state, MONSTER_BITE_TICKS * 2);
    expect(before - player.health).toBe(MONSTER_BITE_DAMAGE * 2);
  });

  it("killing a player counts a death, no kill, and emits a kill by the monster", () => {
    const { state, player } = setup();
    state.nextMonsterSpawnTick = Infinity;
    const m = monster(state, 2, 1.5);
    player.health = MONSTER_BITE_DAMAGE;
    updateMonsters(state);
    expect(player.life).toBe("dead");
    expect(player.deaths).toBe(1);
    expect(player.kills).toBe(0);
    expect(player.respawnAtTick).toBe(state.tick + RESPAWN_TICKS);
    expect(state.events).toContainEqual({ kind: EventKind.Kill, a: m.id, b: player.id, value: 0 });
  });

  it("ignores dead and hidden players and never walks into walls", () => {
    const { state, player } = setup();
    state.nextMonsterSpawnTick = Infinity;
    const m = monster(state, 15.5, 2.5);
    player.x = 1.5;
    player.y = 2.5;
    player.life = "dead";
    player.respawnAtTick = Infinity;
    for (let i = 0; i < 600; i++) {
      step(state, new Map());
      expect(boxHitsWall(HALL, m.x, m.y, MONSTER_RADIUS)).toBe(false);
    }
    expect(m.targetId).toBe(0);
    expect(player.health).toBe(MAX_HEALTH);
  });
});
