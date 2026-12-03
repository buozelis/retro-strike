import { MAGAZINE_SIZE, MAX_ARMOR, MAX_HEALTH, MAX_PLAYERS, NAME_MAX_LENGTH, SPAWN_PROTECTION_TICKS } from "../constants";
import { chooseSpawnPoint } from "./spawn";
import type { MatchState, PlayerState } from "./state";
import { GunId } from "./weapons";

/** Returns the display name to use, or null if nothing usable remains. */
export function sanitizeName(raw: string): string | null {
  const cleaned = raw.replace(/\p{Cc}/gu, "").trim();
  if (cleaned.length === 0) return null;
  return Array.from(cleaned).slice(0, NAME_MAX_LENGTH).join("").trim();
}

/** Adds a player at a spawn point. Returns null when the match is full. */
export function addPlayer(state: MatchState, name: string): PlayerState | null {
  if (state.players.length >= MAX_PLAYERS) return null;
  const id = state.nextPlayerId++;
  const spawn = chooseSpawnPoint(state, id);

  const player: PlayerState = {
    id,
    name,
    x: spawn.x,
    y: spawn.y,
    yaw: spawn.yaw,
    health: MAX_HEALTH,
    life: "alive",
    respawnAtTick: null,
    ammo: MAGAZINE_SIZE,
    reloadDoneTick: null,
    nextFireTick: 0,
    kills: 0,
    deaths: 0,
    lastInputSeq: 0,
    money: 0,
    weapon: GunId.Rifle,
    armor: MAX_ARMOR,
    lastDamageTick: state.tick,
    grenades: 0,
    nextThrowTick: state.tick,
    protectedUntilTick: state.tick + SPAWN_PROTECTION_TICKS,
    streak: 0,
    multiKill: 0,
    lastKillTick: 0,
    damageBoostUntilTick: 0,
    speedBoostUntilTick: 0,
  };
  // Ids only increase, so appending keeps players sorted by id.
  state.players.push(player);
  return player;
}

export function removePlayer(state: MatchState, id: number): void {
  const index = state.players.findIndex((p) => p.id === id);
  if (index >= 0) state.players.splice(index, 1);
  if (state.players.length === 0) state.firstBloodDone = false;
}
