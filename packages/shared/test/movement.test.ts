import { describe, expect, it } from "vitest";
import { MOVE_SPEED, TICK_SECONDS } from "../src/constants";
import { parseMap } from "../src/map/map";
import { applyMovement } from "../src/sim/movement";

const open = parseMap("t", ["##########", "#........#", "#........#", "#........#", "##########"]);
const STEP = MOVE_SPEED * TICK_SECONDS;

const input = (moveForward: -1 | 0 | 1, moveRight: -1 | 0 | 1, yaw: number) => ({ moveForward, moveRight, yaw });

describe("applyMovement", () => {
  it("moves forward along yaw", () => {
    const body = { x: 3, y: 2.5, yaw: 0 };
    applyMovement(open, body, input(1, 0, 0));
    expect(body.x).toBeCloseTo(3 + STEP);
    expect(body.y).toBeCloseTo(2.5);
  });

  it("strafes right towards +y when facing +x", () => {
    const body = { x: 3, y: 2.5, yaw: 0 };
    applyMovement(open, body, input(0, 1, 0));
    expect(body.x).toBeCloseTo(3);
    expect(body.y).toBeCloseTo(2.5 + STEP);
  });

  it("normalizes diagonal speed", () => {
    const body = { x: 3, y: 2.5, yaw: 0 };
    applyMovement(open, body, input(1, 1, 0));
    expect(Math.hypot(body.x - 3, body.y - 2.5)).toBeCloseTo(STEP);
  });

  it("applies and normalizes yaw even without moving", () => {
    const body = { x: 3, y: 2.5, yaw: 0 };
    applyMovement(open, body, input(0, 0, 3 * Math.PI));
    expect(body.yaw).toBeCloseTo(-Math.PI);
    expect(body.x).toBe(3);
  });

  it("is blocked by walls", () => {
    const body = { x: 8.5, y: 2.5, yaw: 0 };
    for (let i = 0; i < 30; i++) applyMovement(open, body, input(1, 0, 0));
    expect(body.x).toBeLessThan(9 - 0.25);
  });
});
