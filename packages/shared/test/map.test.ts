import { describe, expect, it } from "vitest";
import { MAX_PLAYERS } from "../src/constants";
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

  it("the desert map has 16 spawns, 4 armor pickups, 4 power-ups, and every floor tile is reachable", () => {
    expect([ARENA.width, ARENA.height, ARENA.spawns.length, ARENA.armorSpawns.length]).toEqual([32, 32, 16, 4]);
    expect(ARENA.powerupSpawns.map((p) => p.kind).sort()).toEqual([0, 0, 1, 1]);
    const floor = (x: number, y: number) => tileAt(ARENA, x, y) === 0;
    const start = ARENA.spawns[0]!;
    const seen = new Set([`${Math.floor(start.x)},${Math.floor(start.y)}`]);
    const queue = [[Math.floor(start.x), Math.floor(start.y)] as const];
    while (queue.length > 0) {
      const [x, y] = queue.pop()!;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        const key = `${nx},${ny}`;
        if (!seen.has(key) && floor(nx, ny)) {
          seen.add(key);
          queue.push([nx, ny]);
        }
      }
    }
    expect(seen.size).toBe(ARENA.tiles.filter((t) => t === 0).length);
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
  it("has a spawn point per player, each on floor facing open floor and not next to another spawn", () => {
    expect(ARENA.spawns.length).toBeGreaterThanOrEqual(MAX_PLAYERS);
    for (const s of ARENA.spawns) {
      expect(isSolidAt(ARENA, s.x, s.y)).toBe(false);
      expect(isSolidAt(ARENA, s.x + Math.cos(s.yaw), s.y + Math.sin(s.yaw))).toBe(false);
      const neighbours = ARENA.spawns.filter((o) => o !== s && Math.abs(o.x - s.x) <= 1 && Math.abs(o.y - s.y) <= 1);
      expect(neighbours).toEqual([]);
    }
  });

  it("uses at least 3 wall textures", () => {
    expect(new Set(Array.from(ARENA.tiles).filter((t) => t !== 0)).size).toBeGreaterThanOrEqual(3);
  });
});
