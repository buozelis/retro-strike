import { describe, expect, it } from "vitest";
import { fnv1a } from "../src/hash";

describe("fnv1a", () => {
  it("matches known FNV-1a 32-bit values", () => {
    expect(fnv1a(new Uint8Array())).toBe(0x811c9dc5);
    expect(fnv1a(new Uint8Array([0x61]))).toBe(0xe40c292c); // "a"
    expect(fnv1a(new Uint8Array([0x66, 0x6f, 0x6f, 0x62, 0x61, 0x72]))).toBe(0xbf9cf968); // "foobar"
  });
});
