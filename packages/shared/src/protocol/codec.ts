import { MAX_INPUTS_PER_MESSAGE, NAME_MAX_LENGTH } from "../constants";
import { readScores, readSnapshot } from "./snapshot";
import { MAX_SHOP_ITEM } from "../sim/weapons";
import type { PlayerInput } from "../sim/state";
import {
  MsgType,
  RejectReason,
  type ClientMessage,
  type RosterEntry,
  type ServerMessage,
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


export function encodePing(w: Writer, pingId: number): void {
  resetWriter(w);
  writeU8(w, MsgType.Ping);
  writeU16(w, pingId);
}

export function encodeShutdown(w: Writer): void {
  resetWriter(w);
  writeU8(w, MsgType.Shutdown);
}

const REJECT_REASONS = new Set<number>(Object.values(RejectReason));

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
    case MsgType.Snapshot:
      msg = readSnapshot(r);
      break;
    case MsgType.Scores:
      msg = { type, scores: readScores(r) };
      break;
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
