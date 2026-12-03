import { describe, expect, it } from "vitest";
import {
  decodeClientMessage,
  decodeServerMessage,
  encodeHello,
  encodeInput,
  encodePing,
  encodePong,
  encodeReject,
  encodeRoster,
  encodeShutdown,
  encodeWelcome,
} from "../src/protocol/codec";
import { MsgType, RejectReason } from "../src/protocol/messages";
import { encodeSnapshot } from "../src/protocol/snapshot";
import { ProtocolError } from "../src/protocol/reader";
import { createWriter, writtenBytes } from "../src/protocol/writer";
import type { PlayerInput, PlayerState } from "../src/sim/state";

const w = createWriter(8);
const bytes = () => writtenBytes(w).slice();

const input = (seq: number, overrides: Partial<PlayerInput> = {}): PlayerInput => ({
  seq,
  moveForward: 1,
  moveRight: -1,
  yaw: 1.5,
  fire: true,
  reload: false,
  throwGrenade: false,
  buy: 0,
  ...overrides,
});

const player: PlayerState = {
  id: 65535,
  name: "x",
  x: 12.5,
  y: 3.25,
  yaw: -3,
  health: 75,
  life: "alive",
  respawnAtTick: null,
  ammo: 30,
  reloadDoneTick: 40,
  nextFireTick: 0,
  kills: 7,
  deaths: 65535,
  lastInputSeq: 0,
  money: 9999,
  weapon: 3,
  armor: 100,
  lastDamageTick: 0,
  grenades: 3,
  nextThrowTick: 0,
  protectedUntilTick: 200,
  streak: 4,
  damageBoostUntilTick: 0,
  speedBoostUntilTick: 120,
};

describe("client messages round trip", () => {
  it("Hello", () => {
    encodeHello(w, 1, "Rokas 😀");
    expect(decodeClientMessage(bytes())).toEqual({ type: MsgType.Hello, version: 1, name: "Rokas 😀" });
  });

  it("Input with 3 entries, newest first, all axis values", () => {
    const inputs = [
      input(0xffffffff),
      input(2, { moveForward: -1, moveRight: 0, fire: false, reload: true, throwGrenade: false, buy: 0 }),
      input(1, { moveForward: 0, moveRight: 1, buy: 3 }),
    ];
    encodeInput(w, inputs);
    expect(writtenBytes(w).length).toBe(2 + 3 * 10);
    expect(decodeClientMessage(bytes())).toEqual({ type: MsgType.Input, inputs });
  });

  it("Input writes at most 3 entries", () => {
    encodeInput(w, [input(4), input(3), input(2), input(1)]);
    const msg = decodeClientMessage(bytes());
    expect(msg.type === MsgType.Input && msg.inputs.map((i) => i.seq)).toEqual([4, 3, 2]);
  });

  it("Pong", () => {
    encodePong(w, 65535);
    expect(decodeClientMessage(bytes())).toEqual({ type: MsgType.Pong, pingId: 65535 });
  });
});

describe("server messages round trip", () => {
  it("Welcome, Reject, Roster, Ping, Shutdown", () => {
    encodeWelcome(w, 3, 123456, 30, "arena");
    expect(decodeServerMessage(bytes())).toEqual({ type: MsgType.Welcome, playerId: 3, tick: 123456, tickRate: 30, mapId: "arena" });
    encodeReject(w, RejectReason.ServerFull);
    expect(decodeServerMessage(bytes())).toEqual({ type: MsgType.Reject, reason: 1 });
    encodeRoster(w, [{ id: 1, name: "a" }, { id: 2, name: "<b>" }]);
    expect(decodeServerMessage(bytes())).toEqual({
      type: MsgType.Roster,
      players: [{ playerId: 1, name: "a" }, { playerId: 2, name: "<b>" }],
    });
    encodePing(w, 9);
    expect(decodeServerMessage(bytes())).toEqual({ type: MsgType.Ping, pingId: 9 });
    encodeShutdown(w);
    expect(decodeServerMessage(bytes())).toEqual({ type: MsgType.Shutdown });
  });

  it("Snapshot with players and events", () => {
    const events = [{ kind: 3 as const, a: 1, b: 2, value: 0 }, { kind: 2 as const, a: 1, b: 2, value: 25 }];
    const armor = [{ x: 1, y: 1, availableAtTick: 0 }, { x: 2, y: 2, availableAtTick: 500 }, { x: 3, y: 3, availableAtTick: 99 }];
    const powerups = [{ x: 1, y: 1, kind: 1 as const, availableAtTick: 100 }, { x: 2, y: 2, kind: 0 as const, availableAtTick: 0 }];
    encodeSnapshot(w, 99, 1234, 80.4, [player], [], [], armor, powerups, [], events);
    expect(writtenBytes(w).length).toBe(12 + 27 + 1 + 1 + 2 + 1 + 1 + 1 + 2 * 6);
    expect(decodeServerMessage(bytes())).toEqual({
      type: MsgType.Snapshot,
      tick: 99,
      ackInputSeq: 1234,
      rttMs: 80,
      players: [
        { id: 65535, x: 12.5, y: 3.25, yaw: -3, health: 75, alive: true, reloading: true, ammo: 30, kills: 7, deaths: 65535, money: 9999, weapon: 3, armor: 100, grenades: 3,
          protected: true, damageBoost: false, speedBoost: true, streak: 4 },
      ],
      monsters: [],
      drops: [],
      armorMask: 0b101,
      powerupMask: 0b10,
      grenades: [],
      events,
    });
  });

  it("Snapshot with monsters and drops at 1/256 tile precision", () => {
    const monster = { id: 65535, kind: 0 as const, x: 30.5, y: 1.25, heading: 0, health: 60, targetId: 0, nextThinkTick: 0, nextBiteTick: 0 };
    const drop = { id: 7, kind: 1 as const, x: 2.75, y: 29.5, expiresAtTick: 0 };
    encodeSnapshot(w, 1, 0, 0, [], [monster], [drop], [], [], [{ id: 9, ownerId: 1, x: 4.5, y: 6.25, vx: 0, vy: 0, explodeAtTick: 0 }], []);
    const msg = decodeServerMessage(bytes());
    expect(msg.type === MsgType.Snapshot && [msg.monsters, msg.drops]).toEqual([
      [{ id: 65535, kind: 0 as const, x: 30.5, y: 1.25, health: 60 }],
      [{ id: 7, kind: 1 as const, x: 2.75, y: 29.5 }],
    ]);
    expect(msg.type === MsgType.Snapshot && msg.grenades).toEqual([{ id: 9, x: 4.5, y: 6.25 }]);
    encodeSnapshot(w, 1, 0, 0, [], [{ ...monster, kind: 2 as 0 }], [], [], [], [], []);
    expect(() => decodeServerMessage(bytes())).toThrow(ProtocolError);
  });

  it("worst-case snapshot fits the 32 KB/s budget at 30 Hz", () => {
    const monsters = Array.from({ length: 16 }, (_, i) => ({
      id: 40000 + i, kind: 1 as const, x: 10, y: 10, heading: 0, health: 60, targetId: 0, nextThinkTick: 0, nextBiteTick: 0,
    }));
    const drops = Array.from({ length: 16 }, (_, i) => ({ id: i, kind: 1 as const, x: 5, y: 5, expiresAtTick: 0 }));
    const events = Array.from({ length: 24 }, () => ({ kind: 2 as const, a: 1, b: 2, value: 25 }));
    const grenades = Array.from({ length: 16 }, (_, i) => ({ id: i + 1, ownerId: 1, x: 3, y: 3, vx: 0, vy: 0, explodeAtTick: 0 }));
    const armor = Array.from({ length: 16 }, () => ({ x: 1, y: 1, availableAtTick: 0 }));
    const powerups = Array.from({ length: 8 }, () => ({ x: 1, y: 1, kind: 0 as const, availableAtTick: 0 }));
    encodeSnapshot(w, 1, 0, 0, Array(16).fill(player), monsters, drops, armor, powerups, grenades, events);
    expect(writtenBytes(w).length).toBeLessThanOrEqual(1066);
  });
});

describe("malformed client messages are rejected", () => {
  const reject = (data: number[] | Uint8Array) =>
    expect(() => decodeClientMessage(data instanceof Uint8Array ? data : new Uint8Array(data))).toThrow(ProtocolError);

  it("empty, unknown type, truncated", () => {
    reject([]);
    reject([0x7f]);
    encodeInput(w, [input(1)]);
    reject(bytes().subarray(0, 5));
  });

  it("trailing bytes", () => {
    encodePong(w, 1);
    reject([...bytes(), 0]);
  });

  it("names longer than 16 characters", () => {
    encodeHello(w, 1, "a".repeat(17));
    reject(bytes());
  });

  it("invalid UTF-8 in names", () => {
    reject([MsgType.Hello, 1, 0, 2, 0xc0, 0x80]);
  });

  it("reserved bits, invalid axis bits, bad counts", () => {
    encodeInput(w, [input(1)]);
    const b = bytes();
    b[6] = b[6]! | 0x80;
    reject(b);
    const c = bytes();
    c[6] = (c[6]! & ~0x3) | 0x3;
    reject(c);
    reject([MsgType.Input, 0]);
    reject([MsgType.Input, 4]);
  });

  it("buy values above the last gun id", () => {
    encodeInput(w, [input(1, { buy: 8 })]);
    reject(bytes());
  });

  it("NaN and Infinity yaw", () => {
    encodeInput(w, [input(1, { yaw: NaN })]);
    reject(bytes());
    encodeInput(w, [input(1, { yaw: Infinity })]);
    reject(bytes());
  });
});
