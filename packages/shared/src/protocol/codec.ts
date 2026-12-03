import { MAX_INPUTS_PER_MESSAGE, NAME_MAX_LENGTH } from "../constants";
import { MAX_SHOP_ITEM } from "../sim/weapons";
import { DropKind, EventKind, MonsterKind, type ArmorPickup, type Drop, type GrenadeState, type MatchEvent, type MonsterState, type PlayerInput, type PlayerState } from "../sim/state";
import {
  MsgType,
  RejectReason,
  type ClientMessage,
  type RosterEntry,
  type ServerMessage,
  type SnapshotDrop,
  type SnapshotGrenade,
  type SnapshotMonster,
  type SnapshotPlayer,
} from "./messages";
import { createReader, expectEnd, ProtocolError, readF32, readStr, readU16, readU32, readU8, type Reader } from "./reader";
import { resetWriter, writeF32, writeStr, writeU16, writeU32, writeU8, type Writer } from "./writer";

// ---------- client → server ----------

export function encodeHello(w: Writer, version: number, name: string): void {
  resetWriter(w);
  writeU8(w, MsgType.Hello);
  writeU16(w, version);
  writeStr(w, name);
}

const AXIS_TO_BITS = { 0: 0, 1: 1, [-1]: 2 } as const;

/** `inputs` newest first; at most MAX_INPUTS_PER_MESSAGE are written. */
export function encodeInput(w: Writer, inputs: readonly PlayerInput[]): void {
  const count = Math.min(inputs.length, MAX_INPUTS_PER_MESSAGE);
  resetWriter(w);
  writeU8(w, MsgType.Input);
  writeU8(w, count);
  for (let i = 0; i < count; i++) {
    const input = inputs[i] as PlayerInput;
    const buttons =
      AXIS_TO_BITS[input.moveForward] |
      (AXIS_TO_BITS[input.moveRight] << 2) |
      (input.fire ? 1 << 4 : 0) |
      (input.reload ? 1 << 5 : 0) |
      (input.throwGrenade ? 1 << 6 : 0);
    writeU32(w, input.seq);
    writeU8(w, buttons);
    writeF32(w, input.yaw);
    writeU8(w, input.buy);
  }
}

export function encodePong(w: Writer, pingId: number): void {
  resetWriter(w);
  writeU8(w, MsgType.Pong);
  writeU16(w, pingId);
}

function bitsToAxis(bits: number): -1 | 0 | 1 {
  if (bits === 0) return 0;
  if (bits === 1) return 1;
  if (bits === 2) return -1;
  throw new ProtocolError("invalid axis bits");
}

function readInputEntry(r: Reader): PlayerInput {
  const seq = readU32(r);
  const buttons = readU8(r);
  const yaw = readF32(r);
  const buy = readU8(r);
  if (buy > MAX_SHOP_ITEM) throw new ProtocolError("bad buy");
  if (buttons & 0x80) throw new ProtocolError("reserved bits set");
  if (!Number.isFinite(yaw)) throw new ProtocolError("non-finite yaw");
  return {
    seq,
    moveForward: bitsToAxis(buttons & 0x3),
    moveRight: bitsToAxis((buttons >> 2) & 0x3),
    yaw,
    fire: (buttons & (1 << 4)) !== 0,
    reload: (buttons & (1 << 5)) !== 0,
    throwGrenade: (buttons & (1 << 6)) !== 0,
    buy,
  };
}

/** Throws ProtocolError on any malformed message. */
export function decodeClientMessage(bytes: Uint8Array): ClientMessage {
  const r = createReader(bytes);
  const type = readU8(r);
  let msg: ClientMessage;
  switch (type) {
    case MsgType.Hello: {
      const version = readU16(r);
      const name = readStr(r);
      if (Array.from(name).length > NAME_MAX_LENGTH) throw new ProtocolError("name too long");
      msg = { type, version, name };
      break;
    }
    case MsgType.Input: {
      const count = readU8(r);
      if (count < 1 || count > MAX_INPUTS_PER_MESSAGE) throw new ProtocolError("bad input count");
      const inputs: PlayerInput[] = [];
      for (let i = 0; i < count; i++) inputs.push(readInputEntry(r));
      msg = { type, inputs };
      break;
    }
    case MsgType.Pong:
      msg = { type, pingId: readU16(r) };
      break;
    default:
      throw new ProtocolError(`unknown client message type ${type}`);
  }
  expectEnd(r);
  return msg;
}

// ---------- server → client ----------

export function encodeWelcome(w: Writer, playerId: number, tick: number, tickRate: number, mapId: string): void {
  resetWriter(w);
  writeU8(w, MsgType.Welcome);
  writeU16(w, playerId);
  writeU32(w, tick);
  writeU8(w, tickRate);
  writeStr(w, mapId);
}

export function encodeReject(w: Writer, reason: RejectReason): void {
  resetWriter(w);
  writeU8(w, MsgType.Reject);
  writeU8(w, reason);
}

export function encodeRoster(w: Writer, players: readonly { id: number; name: string }[]): void {
  resetWriter(w);
  writeU8(w, MsgType.Roster);
  writeU8(w, players.length);
  for (const p of players) {
    writeU16(w, p.id);
    writeStr(w, p.name);
  }
}

export function encodeSnapshot(
  w: Writer,
  tick: number,
  ackInputSeq: number,
  rttMs: number,
  players: readonly PlayerState[],
  monsters: readonly MonsterState[],
  drops: readonly Drop[],
  armorPickups: readonly ArmorPickup[],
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
    writeU16(w, p.id);
    writeF32(w, p.x);
    writeF32(w, p.y);
    writeF32(w, p.yaw);
    writeU8(w, p.health);
    writeU8(w, (p.life === "alive" ? 1 : 0) | (p.reloadDoneTick !== null ? 2 : 0));
    writeU8(w, p.ammo);
    writeU16(w, Math.min(0xffff, p.kills));
    writeU16(w, Math.min(0xffff, p.deaths));
    writeU16(w, p.money);
    writeU8(w, p.weapon);
    writeU8(w, p.armor);
    writeU8(w, p.grenades);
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
  let armorMask = 0;
  armorPickups.forEach((a, i) => {
    if (tick >= a.availableAtTick) armorMask |= 1 << i;
  });
  writeU16(w, armorMask);
  writeU8(w, grenades.length);
  for (const g of grenades) {
    writeU16(w, g.id);
    writeU16(w, toFixed(g.x));
    writeU16(w, toFixed(g.y));
  }
  writeU8(w, events.length);
  for (const e of events) {
    writeU8(w, e.kind);
    writeU16(w, e.a);
    writeU16(w, e.b);
    writeU8(w, e.value);
  }
}

/** Tile coordinates as u16 with 1/256 tile precision. */
function toFixed(v: number): number {
  return Math.min(0xffff, Math.max(0, Math.round(v * 256)));
}

export function encodePing(w: Writer, pingId: number): void {
  resetWriter(w);
  writeU8(w, MsgType.Ping);
  writeU16(w, pingId);
}

export function encodeShutdown(w: Writer): void {
  resetWriter(w);
  writeU8(w, MsgType.Shutdown);
}

const EVENT_KINDS = new Set<number>(Object.values(EventKind));
const REJECT_REASONS = new Set<number>(Object.values(RejectReason));

function readSnapshotPlayer(r: Reader): SnapshotPlayer {
  const id = readU16(r);
  const x = readF32(r);
  const y = readF32(r);
  const yaw = readF32(r);
  const health = readU8(r);
  const flags = readU8(r);
  const ammo = readU8(r);
  const kills = readU16(r);
  const deaths = readU16(r);
  const money = readU16(r);
  const weapon = readU8(r);
  const armor = readU8(r);
  const grenades = readU8(r);
  return {
    id, x, y, yaw, health, alive: (flags & 1) !== 0, reloading: (flags & 2) !== 0,
    ammo, kills, deaths, money, weapon, armor, grenades,
  };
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

export function decodeServerMessage(bytes: Uint8Array): ServerMessage {
  const r = createReader(bytes);
  const type = readU8(r);
  let msg: ServerMessage;
  switch (type) {
    case MsgType.Welcome:
      msg = { type, playerId: readU16(r), tick: readU32(r), tickRate: readU8(r), mapId: readStr(r) };
      break;
    case MsgType.Reject: {
      const reason = readU8(r);
      if (!REJECT_REASONS.has(reason)) throw new ProtocolError("unknown reject reason");
      msg = { type, reason: reason as RejectReason };
      break;
    }
    case MsgType.Roster: {
      const count = readU8(r);
      const players: RosterEntry[] = [];
      for (let i = 0; i < count; i++) players.push({ playerId: readU16(r), name: readStr(r) });
      msg = { type, players };
      break;
    }
    case MsgType.Snapshot: {
      const tick = readU32(r);
      const ackInputSeq = readU32(r);
      const rttMs = readU16(r);
      const players: SnapshotPlayer[] = [];
      const playerCount = readU8(r);
      for (let i = 0; i < playerCount; i++) players.push(readSnapshotPlayer(r));
      const monsters: SnapshotMonster[] = [];
      const monsterCount = readU8(r);
      for (let i = 0; i < monsterCount; i++) monsters.push(readMonster(r));
      const drops: SnapshotDrop[] = [];
      const dropCount = readU8(r);
      for (let i = 0; i < dropCount; i++) drops.push(readDrop(r));
      const armorMask = readU16(r);
      const grenades: SnapshotGrenade[] = [];
      const grenadeCount = readU8(r);
      for (let i = 0; i < grenadeCount; i++) grenades.push(readGrenade(r));
      const events: MatchEvent[] = [];
      const eventCount = readU8(r);
      for (let i = 0; i < eventCount; i++) events.push(readEvent(r));
      msg = { type, tick, ackInputSeq, rttMs, players, monsters, drops, armorMask, grenades, events };
      break;
    }
    case MsgType.Ping:
      msg = { type, pingId: readU16(r) };
      break;
    case MsgType.Shutdown:
      msg = { type };
      break;
    default:
      throw new ProtocolError(`unknown server message type ${type}`);
  }
  expectEnd(r);
  return msg;
}
