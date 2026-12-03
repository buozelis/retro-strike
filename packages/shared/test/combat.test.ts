import { describe, expect, it } from "vitest";
import { exposed } from "./util";
import { DAMAGE_PER_HIT, MAX_HEALTH, RESPAWN_TICKS } from "../src/constants";
import { parseMap } from "../src/map/map";
import { resolveShot } from "../src/sim/combat";
import { addPlayer } from "../src/sim/players";
import { createMatch, EventKind, type MatchState, type PlayerState } from "../src/sim/state";

// Open room with one wall block in the middle row. Tests place players explicitly.
const ROOM = parseMap("room", [
  "############",
  "#..........#",
  "#..........#",
  "#.....#....#",
  "#>........<#",
  "############",
]);

/** Off the target's centre line by more than HEADSHOT_RADIUS: a plain body shot. */
const BODY = 0.1;

function setup(count: number): { state: MatchState; players: PlayerState[] } {
  const state = createMatch(ROOM, 7);
  const players: PlayerState[] = [];
  for (let i = 0; i < count; i++) players.push(exposed(addPlayer(state, `p${i + 1}`)));
  return { state, players };
}

function place(p: PlayerState, x: number, y: number, yaw = 0): void {
  p.x = x;
  p.y = y;
  p.yaw = yaw;
}

describe("resolveShot", () => {
  it("hits a target in line of sight and emits shot + hit", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    place(a, 1.5, 1.5);
    place(b, 8.5, 1.5 + BODY);
    resolveShot(state, a);
    expect(b.health).toBe(MAX_HEALTH - DAMAGE_PER_HIT);
    expect(state.events).toEqual([
      { kind: EventKind.Shot, a: a.id, b: 0, value: 0 },
      { kind: EventKind.Hit, a: a.id, b: b.id, value: DAMAGE_PER_HIT },
    ]);
  });

  it("is blocked by walls", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    place(a, 2.5, 3.5);
    place(b, 9.5, 3.5);
    resolveShot(state, a);
    expect(b.health).toBe(MAX_HEALTH);
    expect(state.events.map((e) => e.kind)).toEqual([EventKind.Shot]);
  });

  it("misses when aiming away", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    place(a, 1.5, 1.5, Math.PI / 2);
    place(b, 8.5, 1.5);
    resolveShot(state, a);
    expect(b.health).toBe(MAX_HEALTH);
  });

  it("damages only the closest target", () => {
    const { state, players } = setup(3);
    const [a, far, near] = players as [PlayerState, PlayerState, PlayerState];
    place(a, 1.5, 2.5);
    place(far, 9.5, 2.5);
    place(near, 4.5, 2.5 + BODY);
    resolveShot(state, a);
    expect(near.health).toBe(MAX_HEALTH - DAMAGE_PER_HIT);
    expect(far.health).toBe(MAX_HEALTH);
  });

  it("kills after 4 hits, updates score and schedules respawn", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    place(a, 1.5, 1.5);
    place(b, 6.5, 1.5 + BODY);
    state.tick = 100;
    for (let i = 0; i < 4; i++) resolveShot(state, a);
    expect(b.health).toBe(0);
    expect(b.life).toBe("dead");
    expect(b.respawnAtTick).toBe(100 + RESPAWN_TICKS);
    expect(a.kills).toBe(1);
    expect(b.deaths).toBe(1);
    expect(state.events.filter((e) => e.kind === EventKind.Kill)).toEqual([{ kind: EventKind.Kill, a: a.id, b: b.id, value: 0 }]);
  });

  it("does not hit dead players", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    place(a, 1.5, 1.5);
    place(b, 6.5, 1.5);
    b.life = "dead";
    b.health = 0;
    resolveShot(state, a);
    expect(state.events.map((e) => e.kind)).toEqual([EventKind.Shot]);
  });

  it("uses rewound target positions when given", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    place(a, 1.5, 1.5);
    place(b, 6.5, 4.5); // has since moved out of the line of fire
    resolveShot(state, a, new Map([[b.id, { x: 6.5, y: 1.5 + BODY, alive: true }]]));
    expect(b.health).toBe(MAX_HEALTH - DAMAGE_PER_HIT);
  });

  it("ignores rewound positions where the target was dead", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    place(a, 1.5, 1.5);
    place(b, 6.5, 1.5);
    resolveShot(state, a, new Map([[b.id, { x: 6.5, y: 1.5, alive: false }]]));
    expect(b.health).toBe(MAX_HEALTH);
  });
});
