import { INTERP_DELAY_MS, TICK_MS, yawDelta, type SnapshotDrop, type SnapshotGrenade, type SnapshotMonster, type SnapshotPlayer } from "@rs/shared";

const MAX_SNAPSHOTS = 16;
/** Jumps longer than this (respawn) are not interpolated. */
const TELEPORT_DISTANCE = 2;

interface BufferedSnapshot {
  serverTimeMs: number;
  players: SnapshotPlayer[];
  monsters: SnapshotMonster[];
  drops: SnapshotDrop[];
  grenades: SnapshotGrenade[];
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
  protected: boolean;
  damageBoost: boolean;
}

export interface MonsterView {
  id: number;
  /** MonsterKind; always 0 for grenades. */
  kind: number;
  x: number;
  y: number;
}

export type GrenadeView = MonsterView;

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
  grenades: SnapshotGrenade[] = [],
): void {
  const serverTimeMs = tick * TICK_MS;
  const sample = receivedAtMs - serverTimeMs;
  // Track the lowest-latency arrivals: snap down immediately, drift up slowly.
  if (buf.clockOffsetMs === null || sample < buf.clockOffsetMs) buf.clockOffsetMs = sample;
  else buf.clockOffsetMs += (sample - buf.clockOffsetMs) * 0.01;

  const last = buf.entries[buf.entries.length - 1];
  if (last && serverTimeMs <= last.serverTimeMs) return;
  buf.entries.push({ serverTimeMs, players, monsters, drops, grenades });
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
  out.protected = p.protected;
  out.damageBoost = p.damageBoost;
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
      view = { id: 0, x: 0, y: 0, yaw: 0, alive: false, protected: false, damageBoost: false };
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
    const shown = alpha < 1 ? pa : pb;
    view.alive = shown.alive;
    view.protected = shown.protected;
    view.damageBoost = shown.damageBoost;
  }
  return count;
}

/** Writes `shown` into `out`, each lerped towards its match in `next` by `k`. */
function lerpEntities(
  shown: readonly (SnapshotGrenade & { kind?: number })[],
  next: readonly SnapshotGrenade[] | null,
  k: number,
  out: MonsterView[],
): number {
  let count = 0;
  for (const m of shown) {
    let view = out[count];
    if (!view) {
      view = { id: 0, kind: 0, x: 0, y: 0 };
      out[count] = view;
    }
    count++;
    const n = next?.find((e) => e.id === m.id);
    const f = n ? k : 0;
    view.id = m.id;
    view.kind = m.kind ?? 0;
    view.x = m.x + ((n?.x ?? m.x) - m.x) * f;
    view.y = m.y + ((n?.y ?? m.y) - m.y) * f;
  }
  return count;
}

/** Like `sampleRemotes`, for monsters. A monster appears and disappears with the snapshot it is in. */
export function sampleMonsters(buf: SnapshotBuffer, t: number, out: MonsterView[]): number {
  const { a, b, alpha } = findBracket(buf, t);
  if (!a || !b) return 0;
  const shown = alpha < 1 ? a : b;
  return lerpEntities(shown.monsters, shown === a ? b.monsters : null, alpha, out);
}

/** Like `sampleMonsters`, for live thrown grenades. */
export function sampleGrenades(buf: SnapshotBuffer, t: number, out: GrenadeView[]): number {
  const { a, b, alpha } = findBracket(buf, t);
  if (!a || !b) return 0;
  const shown = alpha < 1 ? a : b;
  return lerpEntities(shown.grenades, shown === a ? b.grenades : null, alpha, out);
}

/** Newest buffered position of grenade `id` (it is gone from the snapshot it explodes in). */
export function lastGrenadePosition(buf: SnapshotBuffer, id: number): SnapshotGrenade | null {
  for (let i = buf.entries.length - 1; i >= 0; i--) {
    const g = (buf.entries[i] as BufferedSnapshot).grenades.find((e) => e.id === id);
    if (g) return g;
  }
  return null;
}

/** Money drops as of server time `t`. */
export function sampleDrops(buf: SnapshotBuffer, t: number): readonly SnapshotDrop[] {
  const { a, b, alpha } = findBracket(buf, t);
  return (alpha < 1 ? a : b)?.drops ?? [];
}
