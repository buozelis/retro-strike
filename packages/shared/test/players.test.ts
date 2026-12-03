import { describe, expect, it } from "vitest";
import { MAX_PLAYERS } from "../src/constants";
import { ARENA } from "../src/map/arena";
import { addPlayer, removePlayer, sanitizeName } from "../src/sim/players";
import { createMatch } from "../src/sim/state";

describe("sanitizeName", () => {
  it("trims and strips control characters", () => {
    expect(sanitizeName("  Ro\u0000kas\n ")).toBe("Rokas");
  });
  it("rejects empty names", () => {
    expect(sanitizeName("   ")).toBeNull();
    expect(sanitizeName("\u0007")).toBeNull();
  });
  it("caps at 16 characters (code points)", () => {
    expect(sanitizeName("a".repeat(30))).toBe("a".repeat(16));
    expect(Array.from(sanitizeName("😀".repeat(20)) ?? "").length).toBe(16);
  });
  it("keeps markup as plain characters", () => {
    expect(sanitizeName("<b>hi</b>")).toBe("<b>hi</b>");
  });
});

describe("addPlayer / removePlayer", () => {
  it("assigns increasing ids that are never reused and keeps players sorted", () => {
    const state = createMatch(ARENA, 1);
    const a = addPlayer(state, "a");
    const b = addPlayer(state, "b");
    removePlayer(state, a!.id);
    const c = addPlayer(state, "c");
    expect([a!.id, b!.id, c!.id]).toEqual([1, 2, 3]);
    expect(state.players.map((p) => p.id)).toEqual([2, 3]);
  });

  it("refuses a 9th player", () => {
    const state = createMatch(ARENA, 1);
    for (let i = 0; i < MAX_PLAYERS; i++) expect(addPlayer(state, `p${i}`)).not.toBeNull();
    expect(addPlayer(state, "late")).toBeNull();
    expect(state.players.length).toBe(MAX_PLAYERS);
  });

  it("spawns players alive with full health and ammo on a spawn point", () => {
    const state = createMatch(ARENA, 1);
    const p = addPlayer(state, "a")!;
    expect(p.life).toBe("alive");
    expect(p.health).toBe(100);
    expect(p.ammo).toBe(30);
    expect(ARENA.spawns.some((s) => s.x === p.x && s.y === p.y)).toBe(true);
  });
});
