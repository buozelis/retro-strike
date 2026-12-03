import { describe, expect, it } from "vitest";
import { addExplosion, explosionProgress, EXPLOSION_MS, pruneExplosions, type Explosion } from "../src/game/explosions";
import { INTRO_MS, TIP_MS, TIPS, tipFor } from "../src/ui/tips";

describe("tips", () => {
  it("cycles every TIP_MS starting with the shop tip", () => {
    expect(tipFor(1000, 1000, false, null)).toBe("PRESS B TO OPEN THE SHOP");
    expect(tipFor(1000 + TIP_MS, 1000, false, null)).toBe(TIPS[1]);
    expect(tipFor(1000 + TIP_MS * TIPS.length, 1000, false, null)).toBe(TIPS[0]);
  });

  it("shows for the intro and until the shop has been opened", () => {
    expect(tipFor(INTRO_MS - 1, 0, true, null)).not.toBeNull();
    expect(tipFor(INTRO_MS, 0, false, null)).not.toBeNull();
    expect(tipFor(INTRO_MS, 0, true, null)).toBeNull();
  });

  it("follows the H override", () => {
    expect(tipFor(0, 0, false, false)).toBeNull();
    expect(tipFor(INTRO_MS * 2, 0, true, true)).not.toBeNull();
  });
});

describe("explosions", () => {
  it("plays for EXPLOSION_MS from its server time, then is pruned", () => {
    const list: Explosion[] = [];
    addExplosion(list, 1, 2, 1000);
    const e = list[0]!;
    expect(explosionProgress(e, 999)).toBe(-1);
    expect(explosionProgress(e, 1000 + EXPLOSION_MS / 2)).toBeCloseTo(0.5);
    pruneExplosions(list, 1000 + EXPLOSION_MS - 1);
    expect(list).toHaveLength(1);
    pruneExplosions(list, 1000 + EXPLOSION_MS);
    expect(list).toHaveLength(0);
  });
});
