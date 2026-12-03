import type { MapDef } from "../map/map";

export type Life = "alive" | "dead";

export interface PlayerState {
  id: number;
  name: string;
  x: number;
  y: number;
  yaw: number;
  health: number;
  life: Life;
  respawnAtTick: number | null;
  ammo: number;
  reloadDoneTick: number | null;
  nextFireTick: number;
  kills: number;
  deaths: number;
  lastInputSeq: number;
}

export const EventKind = {
  Shot: 1,
  Hit: 2,
  Kill: 3,
  Respawn: 4,
} as const;
export type EventKind = (typeof EventKind)[keyof typeof EventKind];

/** shot: a=shooter. hit: a=shooter, b=victim, value=damage. kill: a=killer, b=victim. respawn: a=player. */
export interface MatchEvent {
  kind: EventKind;
  a: number;
  b: number;
  value: number;
}

export interface PlayerInput {
  seq: number;
  moveForward: -1 | 0 | 1;
  moveRight: -1 | 0 | 1;
  yaw: number;
  fire: boolean;
  reload: boolean;
}

export interface MatchState {
  tick: number;
  rngState: number;
  /** Always sorted by id ascending. */
  players: PlayerState[];
  nextPlayerId: number;
  /** Events produced by the most recent step only. */
  events: MatchEvent[];
  /** Static map data; not part of the evolving state. */
  map: MapDef;
}

export function createMatch(map: MapDef, seed: number): MatchState {
  return { tick: 0, rngState: seed >>> 0, players: [], nextPlayerId: 1, events: [], map };
}

export function findPlayer(state: MatchState, id: number): PlayerState | undefined {
  return state.players.find((p) => p.id === id);
}
