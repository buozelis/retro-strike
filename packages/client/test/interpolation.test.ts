import { INTERP_DELAY_MS, TICK_MS, type SnapshotPlayer } from "@rs/shared";
import { describe, expect, it } from "vitest";
import { createSnapshotBuffer, pushSnapshot, renderServerTime, sampleRemotes, type RemoteView } from "../src/net/interpolation";

const player = (id: number, x: number, yaw = 0, alive = true): SnapshotPlayer => ({
  id,
  x,
  y: 5,
  yaw,
  health: 100,
  alive,
  reloading: false,
  ammo: 30,
  kills: 0,
  deaths: 0,
});

describe("interpolation", () => {
  it("renders INTERP_DELAY_MS behind the newest server time", () => {
    const buf = createSnapshotBuffer();
    pushSnapshot(buf, 1000, 30, [player(1, 0)]);
    expect(renderServerTime(buf, 1000)).toBeCloseTo(30 * TICK_MS - INTERP_DELAY_MS);
  });

  it("lerps between the two bracketing snapshots", () => {
    const buf = createSnapshotBuffer();
    pushSnapshot(buf, 0, 0, [player(1, 0)]);
    pushSnapshot(buf, TICK_MS, 1, [player(1, 1)]);
    const out: RemoteView[] = [];
    expect(sampleRemotes(buf, TICK_MS / 2, null, out)).toBe(1);
    expect(out[0]!.x).toBeCloseTo(0.5);
  });

  it("wraps yaw the short way", () => {
    const buf = createSnapshotBuffer();
    pushSnapshot(buf, 0, 0, [player(1, 0, Math.PI - 0.1)]);
    pushSnapshot(buf, TICK_MS, 1, [player(1, 0, -Math.PI + 0.1)]);
    const out: RemoteView[] = [];
    sampleRemotes(buf, TICK_MS / 2, null, out);
    expect(Math.cos(out[0]!.yaw)).toBeCloseTo(-1, 3);
  });

  it("holds the newest snapshot when starved and excludes the local player", () => {
    const buf = createSnapshotBuffer();
    pushSnapshot(buf, 0, 0, [player(1, 0), player(2, 3)]);
    pushSnapshot(buf, TICK_MS, 1, [player(1, 1), player(2, 4)]);
    const out: RemoteView[] = [];
    expect(sampleRemotes(buf, 10 * TICK_MS, 2, out)).toBe(1);
    expect(out[0]).toMatchObject({ id: 1, x: 1 });
  });

  it("does not interpolate across teleports", () => {
    const buf = createSnapshotBuffer();
    pushSnapshot(buf, 0, 0, [player(1, 0)]);
    pushSnapshot(buf, TICK_MS, 1, [player(1, 20)]);
    const out: RemoteView[] = [];
    sampleRemotes(buf, TICK_MS / 2, null, out);
    expect([0, 20]).toContain(out[0]!.x);
  });

  it("reuses view objects between frames", () => {
    const buf = createSnapshotBuffer();
    pushSnapshot(buf, 0, 0, [player(1, 0)]);
    const out: RemoteView[] = [];
    sampleRemotes(buf, 0, null, out);
    const first = out[0];
    sampleRemotes(buf, 0, null, out);
    expect(out[0]).toBe(first);
  });
});
