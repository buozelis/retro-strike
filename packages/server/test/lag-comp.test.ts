import { addPlayer, ARENA, createMatch, MAX_REWIND_TICKS, step } from "@rs/shared";
import { describe, expect, it } from "vitest";
import { createHistory, positionsAt, recordHistory, rewindTicks } from "../src/lag-comp";

describe("rewindTicks", () => {
  it("is RTT + 100 ms interpolation delay in whole ticks", () => {
    expect(rewindTicks(0)).toBe(3);
    expect(rewindTicks(60)).toBe(5);
    expect(rewindTicks(100)).toBe(6);
  });

  it("is capped at 200 ms", () => {
    expect(rewindTicks(400)).toBe(MAX_REWIND_TICKS);
  });
});

describe("position history", () => {
  it("returns historical positions for the requested tick", () => {
    const state = createMatch(ARENA, 1);
    const p = addPlayer(state, "p")!;
    const history = createHistory();
    const xs: number[] = [];
    for (let i = 0; i < 10; i++) {
      step(state, new Map([[p.id, [{ seq: i + 1, moveForward: 1, moveRight: 0, yaw: p.yaw, fire: false, reload: false, throwGrenade: false, buy: 0 }]]]));
      recordHistory(history, state);
      xs[state.tick] = p.x + p.y * 1000;
    }
    for (let back = 0; back <= MAX_REWIND_TICKS; back++) {
      const tick = state.tick - back;
      const pos = positionsAt(history, tick).get(p.id)!;
      expect(pos.x + pos.y * 1000).toBe(xs[tick]);
    }
  });

  it("omits ticks older than the buffer and removed players", () => {
    const state = createMatch(ARENA, 1);
    const a = addPlayer(state, "a")!;
    const history = createHistory();
    for (let i = 0; i < 10; i++) {
      step(state, new Map());
      recordHistory(history, state);
    }
    expect(positionsAt(history, state.tick - MAX_REWIND_TICKS - 1).has(a.id)).toBe(false);
    state.players.length = 0;
    recordHistory(history, state);
    expect(positionsAt(history, state.tick).size).toBe(0);
  });
});
