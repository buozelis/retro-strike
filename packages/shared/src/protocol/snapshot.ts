import { normalizeYaw } from "../angle";
import { MAX_SNAPSHOT_EVENTS, SHOT_HEARING_RANGE } from "../constants";
import {
  DropKind,
  EventKind,
  MonsterKind,
  type ArmorPickup,
  type Drop,
  type GrenadeState,
  type MatchEvent,
  type MonsterState,
  type PlayerState,
  type Powerup,
} from "../sim/state";
import {
  MsgType,
  type ScoreEntry,
  type SnapshotDrop,
  type SnapshotGrenade,
  type SnapshotMonster,
  type SnapshotMsg,
  type SnapshotPlayer,
} from "./messages";
import { ProtocolError, readF32, readU16, readU32, readU8, type Reader } from "./reader";
import { resetWriter, writeF32, writeU16, writeU32, writeU8, type Writer } from "./writer";

const FULL_RECORD = 32;
const TWO_PI = Math.PI * 2;

/** Map coordinate as tiles × 256 in a u16. */
function toFixed(v: number): number {
  return Math.max(0, Math.min(0xffff, Math.round(v * 256)));
}

/** Bit i set when pickup i is available at `tick`. */
function availableMask(pickups: readonly { availableAtTick: number }[], tick: number): number {
  let mask = 0;
  pickups.forEach((p, i) => {
    if (tick >= p.availableAtTick) mask |= 1 << i;
  });
  return mask;
}

/** Events everyone needs (kill feed, announcer, explosions). */
const BROADCAST = new Set<number>([
  EventKind.Kill,
  EventKind.Explode,
  EventKind.Streak,
  EventKind.Shutdown,
  EventKind.Gift,
  EventKind.Powerup,
  EventKind.MultiKill,
  EventKind.FirstBlood,
]);

/**
 * The events recipient `selfId` gets, at most MAX_SNAPSHOT_EVENTS: first broadcast events and
 * events involving the recipient, then shots fired within SHOT_HEARING_RANGE. Order is kept
 * within each group.
 */
export function eventsFor(events: readonly MatchEvent[], selfId: number, players: readonly PlayerState[]): MatchEvent[] {
  const out: MatchEvent[] = [];
  for (const e of events) {
    if (out.length >= MAX_SNAPSHOT_EVENTS) return out;
    if (BROADCAST.has(e.kind) || e.a === selfId || ((e.kind === EventKind.Hit || e.kind === EventKind.Headshot) && e.b === selfId)) out.push(e);
  }
  const self = players.find((p) => p.id === selfId);
  if (!self) return out;
  const range2 = SHOT_HEARING_RANGE * SHOT_HEARING_RANGE;
  for (const e of events) {
    if (out.length >= MAX_SNAPSHOT_EVENTS) break;
    if (e.kind !== EventKind.Shot || e.a === selfId) continue;
    const shooter = players.find((p) => p.id === e.a);
    if (shooter && (shooter.x - self.x) ** 2 + (shooter.y - self.y) ** 2 <= range2) out.push(e);
  }
  return out;
}

/**
 * Snapshot for recipient `selfId`. Every player gets a compact 8-byte record (position at 1/256
 * tile, yaw at 1/256 turn, flags); the recipient's own record also carries exact position and
 * private stats. Kills and deaths of others travel in the Scores message.
 */
export function encodeSnapshot(
  w: Writer,
  tick: number,
  ackInputSeq: number,
  rttMs: number,
  selfId: number,
  players: readonly PlayerState[],
  monsters: readonly MonsterState[],
  drops: readonly Drop[],
  armorPickups: readonly ArmorPickup[],
  powerups: readonly Powerup[],
  grenades: readonly GrenadeState[],
  events: readonly MatchEvent[],
): void {
  resetWriter(w);
  writeU8(w, MsgType.Snapshot);
  writeU32(w, tick);
  writeU32(w, ackInputSeq);
  writeU16(w, Math.min(0xffff, Math.max(0, Math.round(rttMs))));
  writeU8(w, players.length);
  for (const p of players) {
    const full = p.id === selfId;
    writeU16(w, p.id);
    writeU16(w, toFixed(p.x));
    writeU16(w, toFixed(p.y));
    writeU8(w, Math.round((normalizeYaw(p.yaw) / TWO_PI) * 256) & 0xff);
    writeU8(
      w,
      (p.life === "alive" ? 1 : 0) |
        (p.reloadDoneTick !== null ? 2 : 0) |
        (tick < p.protectedUntilTick ? 4 : 0) |
        (tick < p.damageBoostUntilTick ? 8 : 0) |
        (tick < p.speedBoostUntilTick ? 16 : 0) |
        (full ? FULL_RECORD : 0),
    );
    if (!full) continue;
    writeF32(w, p.x);
    writeF32(w, p.y);
    writeF32(w, p.yaw);
    writeU8(w, p.health);
    writeU8(w, p.ammo);
    writeU16(w, Math.min(0xffff, p.kills));
    writeU16(w, Math.min(0xffff, p.deaths));
    writeU16(w, p.money);
    writeU8(w, p.weapon);
    writeU8(w, p.armor);
    writeU8(w, p.grenades);
    writeU8(w, Math.min(0xff, p.streak));
  }
  writeU8(w, monsters.length);
  for (const m of monsters) {
    writeU16(w, m.id);
    writeU8(w, m.kind);
    writeU16(w, toFixed(m.x));
    writeU16(w, toFixed(m.y));
    writeU8(w, m.health);
  }
  writeU8(w, drops.length);
  for (const d of drops) {
    writeU16(w, d.id);
    writeU8(w, d.kind);
    writeU16(w, toFixed(d.x));
    writeU16(w, toFixed(d.y));
  }
  writeU16(w, availableMask(armorPickups, tick));
  writeU8(w, availableMask(powerups, tick));
  writeU8(w, grenades.length);
  for (const g of grenades) {
    writeU16(w, g.id);
    writeU16(w, toFixed(g.x));
    writeU16(w, toFixed(g.y));
  }
  const sent = eventsFor(events, selfId, players);
  writeU8(w, sent.length);
  for (const e of sent) {
    writeU8(w, e.kind);
    writeU16(w, e.a);
    writeU16(w, e.b);
    writeU8(w, e.value);
  }
}

/** Kills and deaths of every player; sent every SCORES_INTERVAL_TICKS. */
export function encodeScores(w: Writer, players: readonly PlayerState[]): void {
  resetWriter(w);
  writeU8(w, MsgType.Scores);
  writeU8(w, players.length);
  for (const p of players) {
    writeU16(w, p.id);
    writeU16(w, Math.min(0xffff, p.kills));
    writeU16(w, Math.min(0xffff, p.deaths));
  }
}

export function readScores(r: Reader): ScoreEntry[] {
  const count = readU8(r);
  const scores: ScoreEntry[] = [];
  for (let i = 0; i < count; i++) scores.push({ id: readU16(r), kills: readU16(r), deaths: readU16(r) });
  return scores;
}

const EVENT_KINDS = new Set<number>(Object.values(EventKind));

function readSnapshotPlayer(r: Reader): SnapshotPlayer {
  const id = readU16(r);
  const x = readU16(r) / 256;
  const y = readU16(r) / 256;
  const yaw = normalizeYaw((readU8(r) / 256) * TWO_PI);
  const flags = readU8(r);
  const p: SnapshotPlayer = {
    id, x, y, yaw, health: 0, alive: (flags & 1) !== 0, reloading: (flags & 2) !== 0,
    ammo: 0, kills: 0, deaths: 0, money: 0, weapon: 0, armor: 0, grenades: 0,
    protected: (flags & 4) !== 0, damageBoost: (flags & 8) !== 0, speedBoost: (flags & 16) !== 0, streak: 0,
  };
  if ((flags & FULL_RECORD) === 0) return p;
  p.x = readF32(r);
  p.y = readF32(r);
  p.yaw = readF32(r);
  p.health = readU8(r);
  p.ammo = readU8(r);
  p.kills = readU16(r);
  p.deaths = readU16(r);
  p.money = readU16(r);
  p.weapon = readU8(r);
  p.armor = readU8(r);
  p.grenades = readU8(r);
  p.streak = readU8(r);
  return p;
}

function readKind(r: Reader, max: number): number {
  const kind = readU8(r);
  if (kind > max) throw new ProtocolError("unknown entity kind");
  return kind;
}

function readMonster(r: Reader): SnapshotMonster {
  const id = readU16(r);
  const kind = readKind(r, MonsterKind.Vinted) as MonsterKind;
  return { id, kind, x: readU16(r) / 256, y: readU16(r) / 256, health: readU8(r) };
}

function readDrop(r: Reader): SnapshotDrop {
  return { id: readU16(r), kind: readKind(r, DropKind.Gift) as DropKind, x: readU16(r) / 256, y: readU16(r) / 256 };
}

const readGrenade = (r: Reader): SnapshotGrenade => ({ id: readU16(r), x: readU16(r) / 256, y: readU16(r) / 256 });

function readEvent(r: Reader): MatchEvent {
  const kind = readU8(r);
  if (!EVENT_KINDS.has(kind)) throw new ProtocolError("unknown event kind");
  return { kind: kind as EventKind, a: readU16(r), b: readU16(r), value: readU8(r) };
}

function readList<T>(r: Reader, read: (r: Reader) => T): T[] {
  const count = readU8(r);
  const out: T[] = [];
  for (let i = 0; i < count; i++) out.push(read(r));
  return out;
}

/** Reads a snapshot body (after the type byte). */
export function readSnapshot(r: Reader): SnapshotMsg {
  const tick = readU32(r);
  const ackInputSeq = readU32(r);
  const rttMs = readU16(r);
  const players = readList(r, readSnapshotPlayer);
  const monsters = readList(r, readMonster);
  const drops = readList(r, readDrop);
  const armorMask = readU16(r);
  const powerupMask = readU8(r);
  const grenades = readList(r, readGrenade);
  const events = readList(r, readEvent);
  return { type: MsgType.Snapshot, tick, ackInputSeq, rttMs, players, monsters, drops, armorMask, powerupMask, grenades, events };
}
