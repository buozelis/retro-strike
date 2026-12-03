import { describe, expect, it } from "vitest";
import { MAX_PLAYERS } from "../src/constants";
import { fnv1a } from "../src/hash";
import { ARENA } from "../src/map/arena";
import { encodeSnapshot } from "../src/protocol/codec";
import { createWriter, writtenBytes } from "../src/protocol/writer";
import { nextInt } from "../src/rng";
import { addPlayer } from "../src/sim/players";
import { createMatch, EventKind, type MatchState, type PlayerInput } from "../src/sim/state";
import { step } from "../src/sim/step";

const TICKS = 30 * 60;
type InputLog = Map<number, PlayerInput[]>[];

/** Scripted bots: aim at the nearest living opponent with noise, wander, fire, drop inputs. */
function scriptInputs(state: MatchState, rng: { rngState: number }): Map<number, PlayerInput[]> {
  const inputs = new Map<number, PlayerInput[]>();
  for (const p of state.players) {
    if (nextInt(rng, 10) === 0) continue;
    let target = null;
    let best = Infinity;
    for (const q of state.players) {
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (q !== p && q.life === "alive" && d < best) [best, target] = [d, q];
    }
    const aim = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.yaw;
    const yaw = aim + (nextInt(rng, 21) - 10) * 0.01;
    inputs.set(p.id, [
      {
        seq: state.tick + 1,
        moveForward: (nextInt(rng, 3) - 1) as -1 | 0 | 1,
        moveRight: (nextInt(rng, 3) - 1) as -1 | 0 | 1,
        yaw: yaw >= Math.PI ? yaw - 2 * Math.PI : yaw < -Math.PI ? yaw + 2 * Math.PI : yaw,
        fire: nextInt(rng, 4) !== 0,
        reload: nextInt(rng, 300) === 0,
      },
    ]);
  }
  return inputs;
}

/** Runs a match. Without `log`, inputs are scripted and recorded; with it, they are replayed. */
function run(log?: InputLog): { hashes: number[]; kills: number; log: InputLog } {
  const state = createMatch(ARENA, 99);
  for (let i = 0; i < MAX_PLAYERS; i++) addPlayer(state, `p${i + 1}`);
  const rng = { rngState: 1234 };
  const recorded: InputLog = [];
  const w = createWriter(1024);
  const hashes: number[] = [];
  let kills = 0;
  for (let t = 0; t < TICKS; t++) {
    const inputs = log ? (log[t] as Map<number, PlayerInput[]>) : scriptInputs(state, rng);
    recorded.push(inputs);
    step(state, inputs);
    kills += state.events.filter((e) => e.kind === EventKind.Kill).length;
    encodeSnapshot(w, state.tick, 0, 0, state.players, state.events);
    hashes.push(fnv1a(writtenBytes(w)));
  }
  return { hashes, kills, log: recorded };
}

describe("replay determinism", () => {
  it("replaying a recorded 8-player input log gives identical snapshots every tick", () => {
    const recorded = run();
    const replayed = run(recorded.log);
    expect(recorded.kills).toBeGreaterThan(5);
    expect(replayed.hashes).toEqual(recorded.hashes);
  });
});
