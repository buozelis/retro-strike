import { MAX_ARMOR, MAX_HEALTH, SPAWN_PROTECTION_TICKS } from "../constants";
import type { SpawnPoint } from "../map/map";
import { nextInt } from "../rng";
import { EventKind, type MatchState, type PlayerState } from "./state";
import { GUNS, GunId } from "./weapons";

const candidates: SpawnPoint[] = [];

/**
 * The spawn point farthest from the nearest living player (other than `forPlayerId`).
 * Ties, including "no living players", are broken with the match PRNG.
 */
export function chooseSpawnPoint(state: MatchState, forPlayerId: number): SpawnPoint {
  candidates.length = 0;
  let best = -1;
  for (const spawn of state.map.spawns) {
    let nearest = Infinity;
    for (const p of state.players) {
      if (p.id === forPlayerId || p.life !== "alive") continue;
      nearest = Math.min(nearest, (p.x - spawn.x) ** 2 + (p.y - spawn.y) ** 2);
    }
    if (nearest > best) {
      best = nearest;
      candidates.length = 0;
    }
    if (nearest === best) candidates.push(spawn);
  }
  const pick = candidates.length === 1 ? candidates[0] : candidates[nextInt(state, candidates.length)];
  if (!pick) throw new Error("map has no spawn points");
  return pick;
}

export function placeAtSpawn(state: MatchState, player: PlayerState): void {
  const spawn = chooseSpawnPoint(state, player.id);
  player.x = spawn.x;
  player.y = spawn.y;
  player.yaw = spawn.yaw;
}

export function respawnPlayer(state: MatchState, player: PlayerState): void {
  placeAtSpawn(state, player);
  player.life = "alive";
  player.health = MAX_HEALTH;
  player.weapon = GunId.Rifle;
  player.armor = MAX_ARMOR;
  player.grenades = 0;
  player.lastDamageTick = state.tick;
  player.ammo = GUNS[GunId.Rifle]!.magazine;
  player.respawnAtTick = null;
  player.reloadDoneTick = null;
  player.nextFireTick = state.tick;
  player.protectedUntilTick = state.tick + SPAWN_PROTECTION_TICKS;
  player.streak = 0;
  player.multiKill = 0;
  player.damageBoostUntilTick = 0;
  player.speedBoostUntilTick = 0;
  state.events.push({ kind: EventKind.Respawn, a: player.id, b: 0, value: 0 });
}
