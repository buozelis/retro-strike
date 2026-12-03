import type { DropKind, MatchEvent, MonsterKind, PlayerInput } from "../sim/state";

export const MsgType = {
  Hello: 0x01,
  Input: 0x02,
  Pong: 0x03,
  Welcome: 0x81,
  Reject: 0x82,
  Roster: 0x83,
  Snapshot: 0x84,
  Ping: 0x85,
  Shutdown: 0x86,
  Scores: 0x87,
} as const;

export const RejectReason = {
  ServerFull: 1,
  VersionMismatch: 2,
  InvalidName: 3,
  RateLimit: 4,
} as const;
export type RejectReason = (typeof RejectReason)[keyof typeof RejectReason];

export interface HelloMsg {
  type: typeof MsgType.Hello;
  version: number;
  name: string;
}
export interface InputMsg {
  type: typeof MsgType.Input;
  /** Newest first, 1–3 entries. */
  inputs: PlayerInput[];
}
export interface PongMsg {
  type: typeof MsgType.Pong;
  pingId: number;
}
export type ClientMessage = HelloMsg | InputMsg | PongMsg;

export interface WelcomeMsg {
  type: typeof MsgType.Welcome;
  playerId: number;
  tick: number;
  tickRate: number;
  mapId: string;
}
export interface RejectMsg {
  type: typeof MsgType.Reject;
  reason: RejectReason;
}
export interface RosterEntry {
  playerId: number;
  name: string;
}
export interface RosterMsg {
  type: typeof MsgType.Roster;
  players: RosterEntry[];
}
/**
 * Other players' records carry only id, position, yaw and flags; private fields (health, ammo,
 * kills, deaths, money, weapon, armor, grenades, streak) are 0 except in the recipient's own record.
 */
export interface SnapshotPlayer {
  id: number;
  x: number;
  y: number;
  yaw: number;
  health: number;
  alive: boolean;
  reloading: boolean;
  ammo: number;
  kills: number;
  deaths: number;
  money: number;
  weapon: number;
  armor: number;
  grenades: number;
  protected: boolean;
  damageBoost: boolean;
  speedBoost: boolean;
  streak: number;
}
export interface SnapshotMonster {
  id: number;
  kind: MonsterKind;
  x: number;
  y: number;
  health: number;
}
export interface SnapshotDrop {
  id: number;
  kind: DropKind;
  x: number;
  y: number;
}
/** A live grenade. */
export interface SnapshotGrenade {
  id: number;
  x: number;
  y: number;
}
export interface SnapshotMsg {
  type: typeof MsgType.Snapshot;
  tick: number;
  ackInputSeq: number;
  rttMs: number;
  players: SnapshotPlayer[];
  monsters: SnapshotMonster[];
  drops: SnapshotDrop[];
  /** Bit i set = map armor pickup i is available. */
  armorMask: number;
  /** Bit i set = map power-up i is available. */
  powerupMask: number;
  grenades: SnapshotGrenade[];
  events: MatchEvent[];
}
export interface PingMsg {
  type: typeof MsgType.Ping;
  pingId: number;
}
export interface ShutdownMsg {
  type: typeof MsgType.Shutdown;
}
export interface ScoreEntry {
  id: number;
  kills: number;
  deaths: number;
}
export interface ScoresMsg {
  type: typeof MsgType.Scores;
  scores: ScoreEntry[];
}
export type ServerMessage = WelcomeMsg | RejectMsg | RosterMsg | SnapshotMsg | PingMsg | ShutdownMsg | ScoresMsg;
