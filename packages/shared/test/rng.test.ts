import { describe, expect, it } from "vitest";
import { nextInt, nextUint32 } from "../src/rng";

describe("rng", () => {
  it("produces the same sequence for the same seed", () => {
    const a = { rngState: 1234 };
    const b = { rngState: 1234 };
    const seqA = Array.from({ length: 20 }, () => nextUint32(a));
    const seqB = Array.from({ length: 20 }, () => nextUint32(b));
    expect(seqA).toEqual(seqB);
    expect(a.rngState).toBe(b.rngState);
  });

  it("produces different sequences for different seeds", () => {
    expect(nextUint32({ rngState: 1 })).not.toBe(nextUint32({ rngState: 2 }));
  });

  it("returns uint32 values and bounded ints", () => {
    const h = { rngState: 42 };
    for (let i = 0; i < 1000; i++) {
      const v = nextUint32(h);
      expect(Number.isInteger(v) && v >= 0 && v <= 0xffffffff).toBe(true);
      const n = nextInt(h, 7);
      expect(n >= 0 && n < 7).toBe(true);
    }
  });
});
