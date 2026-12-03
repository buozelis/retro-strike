import { describe, expect, it } from "vitest";
import { normalizeYaw, yawDelta } from "../src/angle";

describe("normalizeYaw", () => {
  it.each([
    [0, 0],
    [Math.PI, -Math.PI],
    [-Math.PI, -Math.PI],
    [3 * Math.PI, -Math.PI],
    [Math.PI / 2 + 4 * Math.PI, Math.PI / 2],
    [-Math.PI / 2 - 2 * Math.PI, -Math.PI / 2],
  ])("normalizes %f to %f", (input, expected) => {
    expect(normalizeYaw(input)).toBeCloseTo(expected, 10);
  });

  it("always returns a value in [-π, π)", () => {
    for (let a = -20; a < 20; a += 0.37) {
      const n = normalizeYaw(a);
      expect(n).toBeGreaterThanOrEqual(-Math.PI);
      expect(n).toBeLessThan(Math.PI);
    }
  });
});

describe("yawDelta", () => {
  it("takes the short way around", () => {
    expect(yawDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 10);
    expect(yawDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2, 10);
  });
});
