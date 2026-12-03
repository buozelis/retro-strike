import { describe, expect, it } from "vitest";
import { boxHitsWall, slideMove } from "../src/map/collide";
import { parseMap } from "../src/map/map";

const R = 0.25;
const map = parseMap("t", ["######", "#....#", "#....#", "#..#.#", "######"]);

describe("slideMove", () => {
  it("moves freely in open space", () => {
    const p = { x: 2, y: 2 };
    slideMove(map, p, 0.1, 0.05, R);
    expect(p.x).toBeCloseTo(2.1);
    expect(p.y).toBeCloseTo(2.05);
  });

  it("stops flush against a wall", () => {
    const p = { x: 4.6, y: 1.5 };
    slideMove(map, p, 0.2, 0, R);
    expect(p.x).toBeLessThan(5 - R);
    expect(p.x).toBeGreaterThan(5 - R - 0.001);
  });

  it("slides along a wall when moving diagonally into it", () => {
    const p = { x: 2.5, y: 1.26 };
    slideMove(map, p, 0.1, -0.1, R);
    expect(p.x).toBeCloseTo(2.6);
    expect(p.y).toBeGreaterThanOrEqual(1 + R);
  });

  it("never ends up inside a wall after many random moves", () => {
    const p = { x: 2.5, y: 2.5 };
    let seed = 7;
    for (let i = 0; i < 5000; i++) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      const dx = ((seed & 0xff) / 255 - 0.5) * 0.2;
      const dy = (((seed >> 8) & 0xff) / 255 - 0.5) * 0.2;
      slideMove(map, p, dx, dy, R);
      expect(boxHitsWall(map, p.x, p.y, R)).toBe(false);
    }
  });
});
