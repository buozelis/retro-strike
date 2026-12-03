import { describe, expect, it } from "vitest";
import { ARENA } from "../src/map/arena";
import { addPlayer } from "../src/sim/players";
import { createMatch, type PlayerInput } from "../src/sim/state";
import { step } from "../src/sim/step";

const move = (seq: number, yaw = 0): PlayerInput => ({
  seq,
  moveForward: 1,
  moveRight: 0,
  yaw,
  fire: false,
  reload: false,
});

describe("step", () => {
  it("advances the tick and clears events", () => {
    const state = createMatch(ARENA, 1);
    state.events.push({ kind: 1, a: 1, b: 0, value: 0 });
    step(state, new Map());
    expect(state.tick).toBe(1);
    expect(state.events).toEqual([]);
  });

  it("applies inputs and records the last input seq", () => {
    const state = createMatch(ARENA, 1);
    const p = addPlayer(state, "a")!;
    const before = { x: p.x, y: p.y };
    step(state, new Map([[p.id, [move(5, p.yaw)]]]));
    expect(p.lastInputSeq).toBe(5);
    expect({ x: p.x, y: p.y }).not.toEqual(before);
  });

  it("never lowers lastInputSeq", () => {
    const state = createMatch(ARENA, 1);
    const p = addPlayer(state, "a")!;
    step(state, new Map([[p.id, [move(9)]]]));
    step(state, new Map([[p.id, [move(4)]]]));
    expect(p.lastInputSeq).toBe(9);
  });

  it("applies multiple inputs in one tick in order (catch-up)", () => {
    const state = createMatch(ARENA, 1);
    const p = addPlayer(state, "a")!;
    const twice = { x: p.x, y: p.y };
    step(state, new Map([[p.id, [move(1, p.yaw), move(2, p.yaw)]]]));
    expect(p.lastInputSeq).toBe(2);
    const state2 = createMatch(ARENA, 1);
    const q = addPlayer(state2, "a")!;
    step(state2, new Map([[q.id, [move(1, q.yaw)]]]));
    step(state2, new Map([[q.id, [move(2, q.yaw)]]]));
    expect({ x: p.x, y: p.y }).toEqual({ x: q.x, y: q.y });
    expect({ x: p.x, y: p.y }).not.toEqual(twice);
  });

  it("does not move players without input", () => {
    const state = createMatch(ARENA, 1);
    const p = addPlayer(state, "a")!;
    const before = { x: p.x, y: p.y };
    step(state, new Map());
    expect({ x: p.x, y: p.y }).toEqual(before);
  });

  it("gives identical results regardless of input map insertion order", () => {
    const run = (reverse: boolean) => {
      const state = createMatch(ARENA, 1);
      const a = addPlayer(state, "a")!;
      const b = addPlayer(state, "b")!;
      for (let i = 1; i <= 60; i++) {
        const entries: [number, PlayerInput[]][] = [
          [a.id, [move(i, 0.3)]],
          [b.id, [move(i, 2.1)]],
        ];
        step(state, new Map(reverse ? entries.reverse() : entries));
      }
      return state.players.map((p) => [p.x, p.y, p.yaw]);
    };
    expect(run(true)).toEqual(run(false));
  });
});
