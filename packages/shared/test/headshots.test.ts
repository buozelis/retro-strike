import { describe, expect, it } from "vitest";
import { addMonster, exposed } from "./util";
import { DAMAGE_PER_HIT, HEADSHOT_MULTIPLIER, HEADSHOT_RADIUS, MAX_HEALTH, MONSTER_HEALTH } from "../src/constants";
import { parseMap } from "../src/map/map";
import { resolveShot } from "../src/sim/combat";
import { addPlayer } from "../src/sim/players";
import { createMatch, EventKind, type MatchState, type PlayerState } from "../src/sim/state";
import { GunId } from "../src/sim/weapons";

const ROOM = parseMap("room", [
  "############",
  "#>.........#",
  "#..........#",
  "#.........<#",
  "############",
]);

function setup(): { state: MatchState; a: PlayerState; b: PlayerState } {
  const state = createMatch(ROOM, 9);
  const a = exposed(addPlayer(state, "a"));
  const b = exposed(addPlayer(state, "b"));
  Object.assign(a, { x: 1.5, y: 1.5, yaw: 0 });
  Object.assign(b, { x: 6.5, y: 1.5 });
  return { state, a, b };
}

const headshots = (state: MatchState) => state.events.filter((e) => e.kind === EventKind.Headshot);

describe("headshots", () => {
  it("a ray through the centre deals double damage with a headshot event next to the hit", () => {
    const { state, a, b } = setup();
    resolveShot(state, a);
    const damage = DAMAGE_PER_HIT * HEADSHOT_MULTIPLIER;
    expect(b.health).toBe(MAX_HEALTH - damage);
    expect(state.events).toEqual([
      { kind: EventKind.Shot, a: a.id, b: 0, value: 0 },
      { kind: EventKind.Headshot, a: a.id, b: b.id, value: 0 },
      { kind: EventKind.Hit, a: a.id, b: b.id, value: damage },
    ]);
  });

  it("counts up to HEADSHOT_RADIUS off-centre, not beyond", () => {
    const { state, a, b } = setup();
    b.y = 1.5 + HEADSHOT_RADIUS * 0.9;
    resolveShot(state, a);
    expect(headshots(state)).toHaveLength(1);

    state.events.length = 0;
    b.health = MAX_HEALTH;
    b.y = 1.5 + HEADSHOT_RADIUS * 1.1;
    resolveShot(state, a);
    expect(b.health).toBe(MAX_HEALTH - DAMAGE_PER_HIT);
    expect(headshots(state)).toEqual([]);
  });

  it("uses the rewound position for the head", () => {
    const { state, a, b } = setup();
    b.y = 1.6;
    resolveShot(state, a, new Map([[b.id, { x: 6.5, y: 1.5, alive: true }]]));
    expect(b.health).toBe(MAX_HEALTH - DAMAGE_PER_HIT * HEADSHOT_MULTIPLIER);
  });

  it("monsters take no headshots", () => {
    const { state, a, b } = setup();
    b.y = 3.5;
    const m = addMonster(state, 4.5, 1.5);
    resolveShot(state, a);
    expect(m.health).toBe(MONSTER_HEALTH - DAMAGE_PER_HIT);
    expect(headshots(state)).toEqual([]);
  });

  it("a shotgun blast emits one headshot event per victim and doubles only the pellets near the centre", () => {
    const { state, a, b } = setup();
    a.weapon = GunId.Shotgun;
    b.x = 2.5;
    resolveShot(state, a);
    expect(headshots(state)).toHaveLength(1);
    const hit = state.events.find((e) => e.kind === EventKind.Hit)!;
    expect(hit.value).toBeGreaterThan(12 * 7);
    expect(hit.value).toBeLessThan(12 * 7 * HEADSHOT_MULTIPLIER);
  });

  it("no headshot event against a spawn-protected player", () => {
    const { state, a, b } = setup();
    b.protectedUntilTick = 100;
    resolveShot(state, a);
    expect(state.events.map((e) => e.kind)).toEqual([EventKind.Shot]);
  });
});
