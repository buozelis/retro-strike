import { ARENA, addPlayer, createMatch, step, type PlayerInput } from "@rs/shared";
import { describe, expect, it } from "vitest";
import { createPrediction, decayCorrection, predictInput, reconcile, viewX, viewY } from "../src/net/prediction";

const input = (seq: number, yaw: number, moveForward: -1 | 0 | 1 = 1, moveRight: -1 | 0 | 1 = 0): PlayerInput => ({
  seq,
  moveForward,
  moveRight,
  yaw,
  fire: false,
  reload: false, throwGrenade: false, buy: 0,
});

function setup() {
  const server = createMatch(ARENA, 1);
  const player = addPlayer(server, "me")!;
  const pred = createPrediction(ARENA);
  reconcile(pred, { x: player.x, y: player.y, alive: true }, 0);
  return { server, player, pred };
}

describe("prediction", () => {
  it("has zero correction when the server applies the same inputs", () => {
    const { server, player, pred } = setup();
    const inputs = Array.from({ length: 20 }, (_, i) => input(i + 1, player.yaw + i * 0.05, 1, i % 3 === 0 ? 1 : 0));
    for (const i of inputs) predictInput(pred, i);
    // Server has processed only the first 12 so far.
    for (const i of inputs.slice(0, 12)) step(server, new Map([[player.id, [i]]]));
    const error = reconcile(pred, { x: player.x, y: player.y, alive: true }, 12);
    expect(error).toBeLessThan(1e-9);
    expect(pred.pending.map((i) => i.seq)).toEqual(inputs.slice(12).map((i) => i.seq));
  });

  it("absorbs a server disagreement as a visual offset that decays within ~100 ms", () => {
    const { player, pred } = setup();
    predictInput(pred, input(1, player.yaw));
    const predictedX = pred.body.x;
    const predictedY = pred.body.y;
    // Server says we did not move at all (e.g. blocked by something we did not predict).
    const error = reconcile(pred, { x: player.x, y: player.y, alive: true }, 1);
    expect(error).toBeGreaterThan(0);
    // Rendered position does not jump.
    expect(viewX(pred)).toBeCloseTo(predictedX, 9);
    expect(viewY(pred)).toBeCloseTo(predictedY, 9);
    for (let t = 0; t < 100; t += 16) decayCorrection(pred, 16);
    expect(Math.hypot(pred.offsetX, pred.offsetY)).toBeLessThan(error * 0.06);
  });

  it("snaps instead of smoothing on teleports (respawn)", () => {
    const { pred } = setup();
    reconcile(pred, { x: 20.5, y: 20.5, alive: true }, 0);
    expect(pred.offsetX).toBe(0);
    expect(viewX(pred)).toBe(20.5);
  });

  it("does not move while dead", () => {
    const { pred } = setup();
    reconcile(pred, { x: 3.5, y: 3.5, alive: false }, 0);
    predictInput(pred, input(1, 0));
    expect(pred.body.x).toBe(3.5);
  });
});
