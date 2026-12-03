import { INTERP_DELAY_MS, TICK_MS, yawDelta, type SnapshotDrop, type SnapshotMonster, type SnapshotPlayer } from "@rs/shared";

const MAX_SNAPSHOTS = 16;
/** Jumps longer than this (respawn) are not interpolated. */
const TELEPORT_DISTANCE = 2;

interface BufferedSnapshot {
  serverTimeMs: number;
  players: SnapshotPlayer[];
  monsters: SnapshotMonster[];
  drops: SnapshotDrop[];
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

export interface MonsterView {
  id: number;
  x: number;
  y: number;
}

export function createSnapshotBuffer(): SnapshotBuffer {
  return { entries: [], clockOffsetMs: null };
}

export function pushSnapshot(
  buf: SnapshotBuffer,
  receivedAtMs: number,
  tick: number,
  players: SnapshotPlayer[],
  monsters: SnapshotMonster[] = [],
  drops: SnapshotDrop[] = [],
): void {
  const serverTimeMs = tick * TICK_MS;
  const sample = receivedAtMs - serverTimeMs;
  // Track the lowest-latency arrivals: snap down immediately, drift up slowly.
  if (buf.clockOffsetMs === null || sample < buf.clockOffsetMs) buf.clockOffsetMs = sample;
  else buf.clockOffsetMs += (sample - buf.clockOffsetMs) * 0.01;

  const last = buf.entries[buf.entries.length - 1];
  if (last && serverTimeMs <= last.serverTimeMs) return;
  buf.entries.push({ serverTimeMs, players, monsters, drops });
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

const bracket = { a: null as BufferedSnapshot | null, b: null as BufferedSnapshot | null, alpha: 1 };

/** The two snapshots around server time `t` and how far `t` is between them (0..1). */
function findBracket(buf: SnapshotBuffer, t: number): typeof bracket {
  const entries = buf.entries;
  let a = entries[0] ?? null;
  let b = a;
  for (let i = 1; i < entries.length; i++) {
    const e = entries[i] as BufferedSnapshot;
    if (e.serverTimeMs <= t) a = e;
    b = e;
    if (e.serverTimeMs > t) break;
  }
  const span = a && b ? b.serverTimeMs - a.serverTimeMs : 0;
  bracket.a = a;
  bracket.b = b;
  bracket.alpha = a && span > 0 ? Math.min(1, Math.max(0, (t - a.serverTimeMs) / span)) : 1;
  return bracket;
}

/**
 * Fills `out` (reused between frames) with remote players interpolated at server time `t`.
 * Holds the newest snapshot when starved; never extrapolates. Returns the number written.
 */
export function sampleRemotes(buf: SnapshotBuffer, t: number, excludeId: number | null, out: RemoteView[]): number {
  const { a, b, alpha } = findBracket(buf, t);
  if (!a || !b) return 0;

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

/** Like `sampleRemotes`, for monsters. A monster appears and disappears with the snapshot it is in. */
export function sampleMonsters(buf: SnapshotBuffer, t: number, out: MonsterView[]): number {
  const { a, b, alpha } = findBracket(buf, t);
  if (!a || !b) return 0;
  const shown = alpha < 1 ? a : b;
  let count = 0;
  for (const m of shown.monsters) {
    let view = out[count];
    if (!view) {
      view = { id: 0, x: 0, y: 0 };
      out[count] = view;
    }
    count++;
    const next = shown === a ? b.monsters.find((n) => n.id === m.id) : undefined;
    const k = next ? alpha : 0;
    view.id = m.id;
    view.x = m.x + ((next?.x ?? m.x) - m.x) * k;
    view.y = m.y + ((next?.y ?? m.y) - m.y) * k;
  }
  return count;
}

/** Money drops as of server time `t`. */
export function sampleDrops(buf: SnapshotBuffer, t: number): readonly SnapshotDrop[] {
  const { a, b, alpha } = findBracket(buf, t);
  return (alpha < 1 ? a : b)?.drops ?? [];
}
