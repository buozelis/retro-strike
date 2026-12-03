import { INTERP_DELAY_MS, TICK_MS, yawDelta, type SnapshotPlayer } from "@rs/shared";

const MAX_SNAPSHOTS = 16;
/** Jumps longer than this (respawn) are not interpolated. */
const TELEPORT_DISTANCE = 2;

interface BufferedSnapshot {
  serverTimeMs: number;
  players: SnapshotPlayer[];
}

export interface SnapshotBuffer {
  entries: BufferedSnapshot[];
  /** Estimated `localTime - serverTime` for the fastest-arriving snapshots. */
  clockOffsetMs: number | null;
}

export interface RemoteView {
  id: number;
  x: number;
  y: number;
  yaw: number;
  alive: boolean;
}

export function createSnapshotBuffer(): SnapshotBuffer {
  return { entries: [], clockOffsetMs: null };
}

export function pushSnapshot(buf: SnapshotBuffer, receivedAtMs: number, tick: number, players: SnapshotPlayer[]): void {
  const serverTimeMs = tick * TICK_MS;
  const sample = receivedAtMs - serverTimeMs;
  // Track the lowest-latency arrivals: snap down immediately, drift up slowly.
  if (buf.clockOffsetMs === null || sample < buf.clockOffsetMs) buf.clockOffsetMs = sample;
  else buf.clockOffsetMs += (sample - buf.clockOffsetMs) * 0.01;

  const last = buf.entries[buf.entries.length - 1];
  if (last && serverTimeMs <= last.serverTimeMs) return;
  buf.entries.push({ serverTimeMs, players });
  if (buf.entries.length > MAX_SNAPSHOTS) buf.entries.shift();
}

export function renderServerTime(buf: SnapshotBuffer, nowMs: number): number {
  return nowMs - (buf.clockOffsetMs ?? 0) - INTERP_DELAY_MS;
}

function writeView(out: RemoteView, p: SnapshotPlayer): void {
  out.id = p.id;
  out.x = p.x;
  out.y = p.y;
  out.yaw = p.yaw;
  out.alive = p.alive;
}

/**
 * Fills `out` (reused between frames) with remote players interpolated at server time `t`.
 * Holds the newest snapshot when starved; never extrapolates. Returns the number written.
 */
export function sampleRemotes(buf: SnapshotBuffer, t: number, excludeId: number | null, out: RemoteView[]): number {
  const entries = buf.entries;
  if (entries.length === 0) return 0;

  let a = entries[0] as BufferedSnapshot;
  let b = a;
  for (let i = 1; i < entries.length; i++) {
    const e = entries[i] as BufferedSnapshot;
    if (e.serverTimeMs <= t) a = e;
    b = e;
    if (e.serverTimeMs > t) break;
  }
  const span = b.serverTimeMs - a.serverTimeMs;
  const alpha = span > 0 ? Math.min(1, Math.max(0, (t - a.serverTimeMs) / span)) : 1;

  let count = 0;
  for (const pb of b.players) {
    if (pb.id === excludeId) continue;
    let view = out[count];
    if (!view) {
      view = { id: 0, x: 0, y: 0, yaw: 0, alive: false };
      out[count] = view;
    }
    count++;
    const pa = a.players.find((p) => p.id === pb.id);
    if (!pa || Math.hypot(pb.x - pa.x, pb.y - pa.y) > TELEPORT_DISTANCE) {
      writeView(view, alpha < 1 && pa ? pa : pb);
      continue;
    }
    view.id = pb.id;
    view.x = pa.x + (pb.x - pa.x) * alpha;
    view.y = pa.y + (pb.y - pa.y) * alpha;
    view.yaw = pa.yaw + yawDelta(pa.yaw, pb.yaw) * alpha;
    view.alive = alpha < 1 ? pa.alive : pb.alive;
  }
  return count;
}
