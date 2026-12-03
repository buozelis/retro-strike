import { MONSTER_ID_BASE } from "../constants";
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
  money: number;
  /** Gun id, see `GUNS`. */
  weapon: number;
  armor: number;
  /** Tick of the last damage taken; health regenerates REGEN_DELAY_TICKS after it. */
  lastDamageTick: number;
  grenades: number;
  nextThrowTick: number;
  /** Damage is ignored while `tick < protectedUntilTick`. */
  protectedUntilTick: number;
  /** Player kills since the last death. */
  streak: number;
  /** Player kills in the current multi-kill chain, and the tick of the last one. */
  multiKill: number;
  lastKillTick: number;
  /** Power-up effects are active while `tick < …UntilTick`. */
  damageBoostUntilTick: number;
  speedBoostUntilTick: number;
}

export interface GrenadeState {
  id: number;
  ownerId: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  explodeAtTick: number;
}

export const PowerupKind = { Damage: 0, Speed: 1 } as const;
export type PowerupKind = (typeof PowerupKind)[keyof typeof PowerupKind];

/** Power-up at a fixed map point; available when `tick >= availableAtTick`. */
export interface Powerup {
  x: number;
  y: number;
  kind: PowerupKind;
  availableAtTick: number;
}

/** Armor pickup at a fixed map point; available when `tick >= availableAtTick`. */
export interface ArmorPickup {
  x: number;
  y: number;
  availableAtTick: number;
}

export const MonsterKind = { Grunt: 0, Vinted: 1 } as const;
export type MonsterKind = (typeof MonsterKind)[keyof typeof MonsterKind];

export interface MonsterState {
  id: number;
  kind: MonsterKind;
  x: number;
  y: number;
  heading: number;
  health: number;
  /** Player being chased, 0 when wandering. */
  targetId: number;
  nextThinkTick: number;
  nextBiteTick: number;
}

/** Money pays MONEY_DROP_VALUE; a gift grants a random shop item for free. */
export const DropKind = { Money: 0, Gift: 1 } as const;
export type DropKind = (typeof DropKind)[keyof typeof DropKind];

export interface Drop {
  id: number;
  kind: DropKind;
  x: number;
  y: number;
  expiresAtTick: number;
}

export const EventKind = {
  Shot: 1,
  Hit: 2,
  Kill: 3,
  Respawn: 4,
  Pickup: 5,
  Buy: 6,
  Armor: 7,
  Explode: 8,
  Gift: 9,
  Headshot: 10,
  Streak: 11,
  Shutdown: 12,
  Powerup: 13,
  MultiKill: 14,
  FirstBlood: 15,
} as const;
export type EventKind = (typeof EventKind)[keyof typeof EventKind];

/**
 * shot: a=shooter. hit: a=attacker, b=victim, value=damage. kill: a=killer, b=victim.
 * respawn: a=player. pickup: a=player, b=drop, value=dollars/10. buy: a=player, b=shop item.
 * armor: a=player, b=armor pickup index. explode: a=thrower, b=grenade id.
 * gift: a=player, b=shop item granted. headshot: a=attacker, b=victim (alongside the hit).
 * streak: a=player, value=streak length, on reaching a STREAK_NAMES length.
 * shutdown: a=killer, b=victim, value=bounty/10. powerup: a=player, b=power-up index, value=kind.
 * multikill: a=player, value=chain length (2+), on every kill that extends a chain.
 * firstblood: a=killer, b=victim, the first player kill since the server was last empty.
 * Ids ≥ MONSTER_ID_BASE are monsters.
 */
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
  throwGrenade: boolean;
  /** 0 = nothing, otherwise the shop item to buy (`ShopItem`). */
  buy: number;
}

export interface MatchState {
  tick: number;
  rngState: number;
  /** Always sorted by id ascending. */
  players: PlayerState[];
  nextPlayerId: number;
  /** In spawn order. */
  monsters: MonsterState[];
  nextMonsterId: number;
  nextMonsterSpawnTick: number;
  /** Oldest first. */
  drops: Drop[];
  nextDropId: number;
  /** One per map armor spawn, in map order. */
  armorPickups: ArmorPickup[];
  /** One per map power-up spawn, in map order. */
  powerups: Powerup[];
  /** Live grenades, oldest first. */
  grenades: GrenadeState[];
  nextGrenadeId: number;
  /** False until the first player kill; reset when the last player leaves. */
  firstBloodDone: boolean;
  /** Events produced by the most recent step only. */
  events: MatchEvent[];
  /** Static map data; not part of the evolving state. */
  map: MapDef;
}

export function createMatch(map: MapDef, seed: number): MatchState {
  return {
    tick: 0,
    rngState: seed >>> 0,
    players: [],
    nextPlayerId: 1,
    monsters: [],
    nextMonsterId: MONSTER_ID_BASE,
    nextMonsterSpawnTick: 0,
    drops: [],
    nextDropId: 1,
    armorPickups: map.armorSpawns.map((p) => ({ x: p.x, y: p.y, availableAtTick: 0 })),
    powerups: map.powerupSpawns.map((p) => ({ x: p.x, y: p.y, kind: p.kind as PowerupKind, availableAtTick: 0 })),
    grenades: [],
    nextGrenadeId: 1,
    firstBloodDone: false,
    events: [],
    map,
  };
}

export function findPlayer(state: MatchState, id: number): PlayerState | undefined {
  return state.players.find((p) => p.id === id);
}

export function isMonsterId(id: number): boolean {
  return id >= MONSTER_ID_BASE;
}

/** Announcer text for streak lengths (player kills without dying) that get announced. */
export const STREAK_NAMES: Readonly<Record<number, string>> = {
  3: "KILLING SPREE",
  5: "RAMPAGE",
  7: "DOMINATING",
  10: "UNSTOPPABLE",
  15: "GODLIKE",
};

/** Announcer text for multi-kills: player kills each within MULTI_KILL_WINDOW_TICKS of the last. */
export const MULTI_KILL_NAMES: Readonly<Record<number, string>> = {
  2: "DOUBLE KILL",
  3: "MULTI KILL",
  4: "MEGA KILL",
  5: "ULTRA KILL",
  6: "MONSTER KILL",
};

/** Name for a multi-kill count; 6 and above are all MONSTER KILL. */
export function multiKillName(count: number): string {
  return MULTI_KILL_NAMES[Math.min(count, 6)] ?? "";
}
