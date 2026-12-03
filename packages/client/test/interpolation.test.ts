import { INTERP_DELAY_MS, TICK_MS, type SnapshotPlayer } from "@rs/shared";
import { describe, expect, it } from "vitest";
import {
  createSnapshotBuffer,
  lastGrenadePosition,
  pushSnapshot,
  renderServerTime,
  sampleDrops,
  sampleGrenades,
  sampleMonsters,
  sampleRemotes,
  type GrenadeView,
  type MonsterView,
  type RemoteView,
} from "../src/net/interpolation";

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
  money: 0,
  weapon: 0,
  armor: 100,
  grenades: 0,
  protected: false,
  damageBoost: false,
  speedBoost: false,
  streak: 0,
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

  it("lerps monsters, hides dead ones with their snapshot, and shows drops", () => {
    const buf = createSnapshotBuffer();
    const m = (id: number, x: number) => ({ id, kind: 0 as const, x, y: 2, health: 60 });
    pushSnapshot(buf, 0, 0, [], [m(40000, 0), m(40001, 5)], []);
    pushSnapshot(buf, TICK_MS, 1, [], [m(40000, 1)], [{ id: 1, kind: 0 as const, x: 5, y: 2 }]);
    const out: MonsterView[] = [];
    expect(sampleMonsters(buf, TICK_MS / 2, out)).toBe(2);
    expect(out[0]!.x).toBeCloseTo(0.5);
    expect(out[1]!.x).toBe(5);
    expect(sampleDrops(buf, TICK_MS / 2)).toEqual([]);
    expect(sampleMonsters(buf, TICK_MS, out)).toBe(1);
    expect(sampleDrops(buf, TICK_MS)).toEqual([{ id: 1, kind: 0 as const, x: 5, y: 2 }]);
  });

  it("lerps grenades and remembers where an exploded grenade was last seen", () => {
    const buf = createSnapshotBuffer();
    pushSnapshot(buf, 0, 0, [], [], [], [{ id: 7, x: 2, y: 2 }]);
    pushSnapshot(buf, TICK_MS, 1, [], [], [], [{ id: 7, x: 3, y: 2 }]);
    pushSnapshot(buf, TICK_MS * 2, 2, [], [], [], []);
    const out: GrenadeView[] = [];
    expect(sampleGrenades(buf, TICK_MS / 2, out)).toBe(1);
    expect(out[0]).toMatchObject({ id: 7, y: 2 });
    expect(out[0]!.x).toBeCloseTo(2.5);
    expect(sampleGrenades(buf, TICK_MS * 2, out)).toBe(0);
    expect(lastGrenadePosition(buf, 7)).toEqual({ id: 7, x: 3, y: 2 });
    expect(lastGrenadePosition(buf, 8)).toBeNull();
  });
});
