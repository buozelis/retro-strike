import { describe, expect, it } from "vitest";
import { reconnectDelayMs } from "../src/net/socket";

describe("reconnectDelayMs", () => {
  it("doubles from 0.5 s and caps at 8 s", () => {
    expect([0, 1, 2, 3, 4, 5, 10].map(reconnectDelayMs)).toEqual([500, 1000, 2000, 4000, 8000, 8000, 8000]);
  });
});
