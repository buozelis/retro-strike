import { ARENA, addPlayer, applyMovement, createMatch, SPEED_BOOST_MULTIPLIER, step, type PlayerInput } from "@rs/shared";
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

  it("predicts and replays at SPEED_BOOST_MULTIPLIER while the snapshot says speedBoost", () => {
    const { player, pred } = setup();
    const start = { x: player.x, y: player.y };
    reconcile(pred, { ...start, alive: true, speedBoost: true }, 0);
    const inputs = Array.from({ length: 6 }, (_, i) => input(i + 1, player.yaw));
    for (const i of inputs) predictInput(pred, i);

    const expected = { ...start, yaw: player.yaw };
    for (const i of inputs) applyMovement(ARENA, expected, i, SPEED_BOOST_MULTIPLIER);
    expect(pred.body.x).toBeCloseTo(expected.x, 9);
    expect(pred.body.y).toBeCloseTo(expected.y, 9);

    // Server acked 3 inputs at boosted speed; replaying the other 3 boosted leaves no correction.
    const acked = { ...start, yaw: player.yaw };
    for (const i of inputs.slice(0, 3)) applyMovement(ARENA, acked, i, SPEED_BOOST_MULTIPLIER);
    expect(reconcile(pred, { x: acked.x, y: acked.y, alive: true, speedBoost: true }, 3)).toBeLessThan(1e-9);

    // Boost ends: further inputs move at normal speed.
    reconcile(pred, { x: expected.x, y: expected.y, alive: true, speedBoost: false }, 6);
    predictInput(pred, input(7, player.yaw));
    const normal = { x: expected.x, y: expected.y, yaw: player.yaw };
    applyMovement(ARENA, normal, input(7, player.yaw));
    expect(pred.body.x).toBeCloseTo(normal.x, 9);
    expect(pred.body.y).toBeCloseTo(normal.y, 9);
  });

  it("does not move while dead", () => {
    const { pred } = setup();
    reconcile(pred, { x: 3.5, y: 3.5, alive: false }, 0);
    predictInput(pred, input(1, 0));
    expect(pred.body.x).toBe(3.5);
  });
});
