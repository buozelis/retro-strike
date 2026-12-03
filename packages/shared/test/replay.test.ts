import { describe, expect, it } from "vitest";
import { MAX_PLAYERS } from "../src/constants";
import { fnv1a } from "../src/hash";
import { ARENA } from "../src/map/arena";
import { encodeSnapshot } from "../src/protocol/snapshot";
import { createWriter, writtenBytes } from "../src/protocol/writer";
import { nextInt } from "../src/rng";
import { addPlayer } from "../src/sim/players";
import { createMatch, EventKind, isMonsterId, type MatchState, type PlayerInput } from "../src/sim/state";
import { step } from "../src/sim/step";

const TICKS = 30 * 60;
type InputLog = Map<number, PlayerInput[]>[];

/**
 * Scripted bots: even ids aim at the nearest living opponent or monster; odd ids head for the
 * nearest money drop, available armor pickup or available power-up when there is one. Noise, wandering, fire,
 * occasional buys (every shop item) and grenade throws, dropped inputs.
 */
function scriptInputs(state: MatchState, rng: { rngState: number }): Map<number, PlayerInput[]> {
  const inputs = new Map<number, PlayerInput[]>();
  for (const p of state.players) {
    if (nextInt(rng, 10) === 0) continue;
    let target: { x: number; y: number } | null = null;
    let best = Infinity;
    const looting = p.id % 2 === 1;
    const loot = [
      ...state.drops,
      ...state.armorPickups.filter((a) => state.tick >= a.availableAtTick && p.armor < 100),
      ...state.powerups.filter((u) => state.tick >= u.availableAtTick),
    ];
    for (const l of looting ? loot : []) {
      const d = (l.x - p.x) ** 2 + (l.y - p.y) ** 2;
      if (d < best) [best, target] = [d, l];
    }
    for (const q of target ? [] : state.players) {
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (q !== p && q.life === "alive" && d < best) [best, target] = [d, q];
    }
    for (const m of target && looting ? [] : state.monsters) {
      const d = (m.x - p.x) ** 2 + (m.y - p.y) ** 2;
      if (d < best) [best, target] = [d, m];
    }
    const aim = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.yaw;
    const yaw = aim + (nextInt(rng, 21) - 10) * 0.01;
    inputs.set(p.id, [
      {
        seq: state.tick + 1,
        moveForward: looting && target ? 1 : ((nextInt(rng, 3) - 1) as -1 | 0 | 1),
        moveRight: (nextInt(rng, 3) - 1) as -1 | 0 | 1,
        yaw: yaw >= Math.PI ? yaw - 2 * Math.PI : yaw < -Math.PI ? yaw + 2 * Math.PI : yaw,
        fire: nextInt(rng, 4) !== 0,
        reload: nextInt(rng, 300) === 0,
        throwGrenade: nextInt(rng, 40) === 0,
        buy: nextInt(rng, 60) === 0 ? 1 + nextInt(rng, 7) : 0,
      },
    ]);
  }
  return inputs;
}

/** Runs a match. Without `log`, inputs are scripted and recorded; with it, they are replayed. */
interface RunResult {
  hashes: number[];
  kills: number;
  monsterKills: number;
  /** Money and armor pickups. */
  pickups: number;
  buys: number;
  explosions: number;
  headshots: number;
  streaks: number;
  powerups: number;
  multiKills: number;
  log: InputLog;
}

function run(log?: InputLog): RunResult {
  const state = createMatch(ARENA, 99);
  for (let i = 0; i < MAX_PLAYERS; i++) addPlayer(state, `p${i + 1}`);
  const rng = { rngState: 1234 };
  const recorded: InputLog = [];
  const w = createWriter(1024);
  const hashes: number[] = [];
  let kills = 0;
  let monsterKills = 0;
  let pickups = 0;
  let buys = 0;
  let explosions = 0;
  let headshots = 0;
  let streaks = 0;
  let powerups = 0;
  let multiKills = 0;
  for (let t = 0; t < TICKS; t++) {
    const inputs = log ? (log[t] as Map<number, PlayerInput[]>) : scriptInputs(state, rng);
    recorded.push(inputs);
    step(state, inputs);
    for (const e of state.events) {
      if (e.kind === EventKind.Kill && isMonsterId(e.b)) monsterKills++;
      else if (e.kind === EventKind.Kill) kills++;
      else if (e.kind === EventKind.Pickup || e.kind === EventKind.Armor) pickups++;
      else if (e.kind === EventKind.Buy) buys++;
      else if (e.kind === EventKind.Explode) explosions++;
      else if (e.kind === EventKind.Headshot) headshots++;
      else if (e.kind === EventKind.Streak) streaks++;
      else if (e.kind === EventKind.Powerup) powerups++;
      else if (e.kind === EventKind.MultiKill) multiKills++;
    }
    encodeSnapshot(w, state.tick, 0, 0, 1, state.players, state.monsters, state.drops, state.armorPickups, state.powerups, state.grenades, state.events);
    hashes.push(fnv1a(writtenBytes(w)));
  }
  return { hashes, kills, monsterKills, pickups, buys, explosions, headshots, streaks, powerups, multiKills, log: recorded };
}

describe("replay determinism", () => {
  it("replaying a recorded full-match input log gives identical snapshots every tick", () => {
    const recorded = run();
    const replayed = run(recorded.log);
    expect(recorded.kills).toBeGreaterThan(5);
    expect(recorded.monsterKills).toBeGreaterThan(0);
    expect(recorded.pickups).toBeGreaterThan(0);
    expect(recorded.buys).toBeGreaterThan(0);
    expect(recorded.explosions).toBeGreaterThan(0);
    expect(recorded.headshots).toBeGreaterThan(0);
    expect(recorded.streaks).toBeGreaterThan(0);
    expect(recorded.powerups).toBeGreaterThan(0);
    expect(recorded.multiKills).toBeGreaterThan(0);
    expect(replayed.hashes).toEqual(recorded.hashes);
  });
});
