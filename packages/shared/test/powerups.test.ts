import { describe, expect, it } from "vitest";
import { addMonster, exposed, primeGrenade } from "./util";
import {
  DAMAGE_BOOST_MULTIPLIER,
  DAMAGE_PER_HIT,
  MAX_HEALTH,
  MONSTER_HEALTH,
  MOVE_SPEED,
  POWERUP_DURATION_TICKS,
  POWERUP_RESPAWN_TICKS,
  SPEED_BOOST_MULTIPLIER,
  TICK_SECONDS,
} from "../src/constants";
import { parseMap } from "../src/map/map";
import { blastDamage, updateGrenades } from "../src/sim/grenades";
import { damagePlayer, resolveShot } from "../src/sim/combat";
import { addPlayer } from "../src/sim/players";
import { updatePowerups } from "../src/sim/powerups";
import { createMatch, EventKind, PowerupKind, type MatchState, type PlayerInput, type PlayerState } from "../src/sim/state";
import { step } from "../src/sim/step";
import { GunId } from "../src/sim/weapons";

// `d` double damage at (3.5, 1.5), `s` speed at (8.5, 3.5).
const ROOM = parseMap("room", [
  "############",
  "#>.d.......#",
  "#..........#",
  "#.......s.<#",
  "############",
]);

function setup(count = 2): { state: MatchState; players: PlayerState[] } {
  const state = createMatch(ROOM, 8);
  state.nextMonsterSpawnTick = Infinity;
  const players: PlayerState[] = [];
  for (let i = 0; i < count; i++) players.push(exposed(addPlayer(state, `p${i}`)));
  players.forEach((p, i) => Object.assign(p, { x: 1.5, y: 1.5 + i, yaw: 0 }));
  return { state, players };
}

describe("power-up pickup", () => {
  it("map tiles become power-ups, available from the start", () => {
    const { state } = setup();
    expect(state.powerups).toEqual([
      { x: 3.5, y: 1.5, kind: PowerupKind.Damage, availableAtTick: 0 },
      { x: 8.5, y: 3.5, kind: PowerupKind.Speed, availableAtTick: 0 },
    ]);
  });

  it("a living player on it gets the effect, the lowest id wins ties, and it comes back later", () => {
    const { state, players } = setup();
    const [a, b] = players as [PlayerState, PlayerState];
    state.tick = 40;
    Object.assign(a, { x: 3.6, y: 1.5 });
    Object.assign(b, { x: 3.4, y: 1.5 });
    updatePowerups(state);
    expect(a.damageBoostUntilTick).toBe(40 + POWERUP_DURATION_TICKS);
    expect(b.damageBoostUntilTick).toBe(0);
    expect(state.powerups[0]!.availableAtTick).toBe(40 + POWERUP_RESPAWN_TICKS);
    expect(state.events).toEqual([{ kind: EventKind.Powerup, a: a.id, b: 0, value: PowerupKind.Damage }]);

    state.events.length = 0;
    state.tick = 40 + POWERUP_RESPAWN_TICKS - 1;
    updatePowerups(state);
    expect(state.events).toEqual([]);
    state.tick++;
    updatePowerups(state);
    expect(state.events).toEqual([{ kind: EventKind.Powerup, a: a.id, b: 0, value: PowerupKind.Damage }]);
  });

  it("speed sets its own timer; the dead and the far away take nothing", () => {
    const { state, players } = setup();
    const [a, b] = players as [PlayerState, PlayerState];
    Object.assign(a, { x: 8.5, y: 3.5, life: "dead" });
    Object.assign(b, { x: 8.5, y: 2.9 });
    updatePowerups(state);
    expect(state.events).toEqual([]);
    a.life = "alive";
    updatePowerups(state);
    expect([a.speedBoostUntilTick, a.damageBoostUntilTick]).toEqual([POWERUP_DURATION_TICKS, 0]);
    expect(state.events).toEqual([{ kind: EventKind.Powerup, a: a.id, b: 1, value: PowerupKind.Speed }]);
  });

  it("is collected during step and dying clears the effects", () => {
    const { state, players } = setup();
    const [a, b] = players as [PlayerState, PlayerState];
    Object.assign(a, { x: 3.5, y: 1.5 });
    step(state, new Map());
    expect(a.damageBoostUntilTick).toBe(POWERUP_DURATION_TICKS);
    a.speedBoostUntilTick = 100;
    damagePlayer(state, a, b.id, 200);
    expect([a.damageBoostUntilTick, a.speedBoostUntilTick]).toEqual([0, 0]);
  });
});

describe("double damage", () => {
  it("doubles bullet damage to players and monsters until it expires", () => {
    const { state, players } = setup();
    const [a, b] = players as [PlayerState, PlayerState];
    Object.assign(b, { x: 6.5, y: 1.6 });
    a.damageBoostUntilTick = 10;
    resolveShot(state, a);
    expect(b.health).toBe(MAX_HEALTH - DAMAGE_PER_HIT * DAMAGE_BOOST_MULTIPLIER);

    b.y = 3.5;
    const m = addMonster(state, 5.5, 1.5);
    resolveShot(state, a);
    expect(m.health).toBe(MONSTER_HEALTH - DAMAGE_PER_HIT * DAMAGE_BOOST_MULTIPLIER);

    state.tick = 10;
    state.events.length = 0;
    resolveShot(state, a);
    expect(state.events.find((e) => e.kind === EventKind.Hit)!.value).toBe(DAMAGE_PER_HIT);
  });

  it("doubles grenade damage to players and monsters", () => {
    const { state, players } = setup();
    const [a, b] = players as [PlayerState, PlayerState];
    Object.assign(b, { x: 6.0, y: 2.5 });
    const m = addMonster(state, 10.6, 2.5);
    a.damageBoostUntilTick = 10;
    primeGrenade(state, a.id, 8.0, 2.5);
    updateGrenades(state);
    expect(b.health).toBe(MAX_HEALTH - blastDamage(2) * DAMAGE_BOOST_MULTIPLIER);
    expect(m.health).toBe(MONSTER_HEALTH - blastDamage(2.6) * DAMAGE_BOOST_MULTIPLIER);
  });

  it("stacks with headshots, the hit value clamped to 255", () => {
    const { state, players } = setup();
    const [a, b] = players as [PlayerState, PlayerState];
    Object.assign(b, { x: 6.5, y: 1.5 });
    Object.assign(a, { weapon: GunId.Sniper, damageBoostUntilTick: 10 });
    resolveShot(state, a);
    expect(state.events.find((e) => e.kind === EventKind.Hit)!.value).toBe(255);
    expect(b.life).toBe("dead");
  });
});

describe("speed boost", () => {
  const forward = (seq: number): PlayerInput => ({ seq, moveForward: 1, moveRight: 0, yaw: 0, fire: false, reload: false, throwGrenade: false, buy: 0 });

  it("moves SPEED_BOOST_MULTIPLIER times as far per tick while active", () => {
    const { state, players } = setup();
    const [a, b] = players as [PlayerState, PlayerState];
    Object.assign(b, { x: 1.5, y: 2.5, speedBoostUntilTick: 1 });
    step(state, new Map([[a.id, [forward(1)]], [b.id, [forward(1)]]]));
    const normal = MOVE_SPEED * TICK_SECONDS;
    expect(a.x - 1.5).toBeCloseTo(normal);
    expect(b.x - 1.5).toBeCloseTo(normal * SPEED_BOOST_MULTIPLIER);

    const before = b.x;
    step(state, new Map([[b.id, [forward(2)]]]));
    expect(b.x - before).toBeCloseTo(normal);
  });
});
