import { describe, expect, it } from "vitest";
import { parseMap } from "../src/map/map";
import { castRay, createRayHit, hasLineOfSight } from "../src/map/raycast";

const map = parseMap("t", ["#######", "#.....#", "#..2..#", "#.....#", "#######"]);

describe("castRay", () => {
  it("hits the east wall at the right distance", () => {
    const hit = createRayHit();
    expect(castRay(map, 1.5, 1.5, 1, 0, 100, hit)).toBe(true);
    expect(hit.t).toBeCloseTo(4.5);
    expect(hit.tileX).toBe(6);
    expect(hit.side).toBe(0);
    expect(hit.tile).toBe(1);
  });

  it("reports the texture id and y side", () => {
    const hit = createRayHit();
    expect(castRay(map, 3.5, 3.5, 0, -1, 100, hit)).toBe(true);
    expect(hit.tile).toBe(2);
    expect(hit.side).toBe(1);
    expect(hit.t).toBeCloseTo(0.5);
  });

  it("returns false when the wall is beyond maxT", () => {
    expect(castRay(map, 1.5, 1.5, 1, 0, 2, createRayHit())).toBe(false);
  });
});

describe("hasLineOfSight", () => {
  it("is true in open space and false through a pillar", () => {
    expect(hasLineOfSight(map, 1.5, 1.5, 5.5, 1.5)).toBe(true);
    expect(hasLineOfSight(map, 1.5, 2.5, 5.5, 2.5)).toBe(false);
  });
});
