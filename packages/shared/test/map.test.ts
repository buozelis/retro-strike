import { describe, expect, it } from "vitest";
import { ARENA } from "../src/map/arena";
import { isSolidAt, parseMap, tileAt } from "../src/map/map";

describe("parseMap", () => {
  it("parses walls, floor and spawns", () => {
    const map = parseMap("t", ["#####", "#>.2#", "#.v.#", "#####"]);
    expect(map.width).toBe(5);
    expect(map.height).toBe(4);
    expect(tileAt(map, 0, 0)).toBe(1);
    expect(tileAt(map, 3, 1)).toBe(2);
    expect(tileAt(map, 2, 1)).toBe(0);
    expect(map.spawns).toEqual([
      { x: 1.5, y: 1.5, yaw: 0 },
      { x: 2.5, y: 2.5, yaw: Math.PI / 2 },
    ]);
  });

  it("parses monster spawn points as floor", () => {
    const map = parseMap("t", ["####", "#m>#", "####"]);
    expect(tileAt(map, 1, 1)).toBe(0);
    expect(map.monsterSpawns).toEqual([{ x: 1.5, y: 1.5 }]);
    expect(ARENA.monsterSpawns.length).toBeGreaterThanOrEqual(8);
  });

  it("treats outside the map as wall", () => {
    const map = parseMap("t", ["###", "#.#", "###"]);
    expect(tileAt(map, -1, 1)).toBe(1);
    expect(tileAt(map, 1, 99)).toBe(1);
    expect(isSolidAt(map, 1.5, 1.5)).toBe(false);
  });

  it("rejects ragged rows, unknown tiles and open edges", () => {
    expect(() => parseMap("t", ["###", "#.", "###"])).toThrow(/length/);
    expect(() => parseMap("t", ["###", "#x#", "###"])).toThrow(/unknown/);
    expect(() => parseMap("t", ["#.#", "#.#", "###"])).toThrow(/open edge/);
  });
});

describe("ARENA", () => {
  it("has at least 8 spawn points, all on floor", () => {
    expect(ARENA.spawns.length).toBeGreaterThanOrEqual(8);
    for (const s of ARENA.spawns) expect(isSolidAt(ARENA, s.x, s.y)).toBe(false);
  });

  it("uses at least 3 wall textures", () => {
    expect(new Set(Array.from(ARENA.tiles).filter((t) => t !== 0)).size).toBeGreaterThanOrEqual(3);
  });
});
