import { MAGAZINE_SIZE, MAX_HEALTH, MAX_PLAYERS, NAME_MAX_LENGTH } from "../constants";
import type { MatchState, PlayerState } from "./state";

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
  const spawn = state.map.spawns[(id - 1) % state.map.spawns.length];
  if (!spawn) throw new Error("map has no spawn points");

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
  };
  // Ids only increase, so appending keeps players sorted by id.
  state.players.push(player);
  return player;
}

export function removePlayer(state: MatchState, id: number): void {
  const index = state.players.findIndex((p) => p.id === id);
  if (index >= 0) state.players.splice(index, 1);
}
