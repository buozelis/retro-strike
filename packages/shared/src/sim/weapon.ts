import { FIRE_INTERVAL_TICKS, MAGAZINE_SIZE, RELOAD_TICKS } from "../constants";
import type { PlayerInput, PlayerState } from "./state";

/** Completes a running reload once its time is up. Call every tick for living players. */
export function finishReload(player: PlayerState, tick: number): void {
  if (player.reloadDoneTick !== null && tick >= player.reloadDoneTick) {
    player.ammo = MAGAZINE_SIZE;
    player.reloadDoneTick = null;
  }
}

export function cancelReload(player: PlayerState): void {
  player.reloadDoneTick = null;
}

function startReload(player: PlayerState, tick: number): void {
  player.reloadDoneTick = tick + RELOAD_TICKS;
}

/** Applies the weapon buttons of one input. Returns true when a shot is fired. */
export function weaponInput(player: PlayerState, input: PlayerInput, tick: number): boolean {
  if (player.reloadDoneTick !== null) return false;
  if (input.reload && player.ammo < MAGAZINE_SIZE) {
    startReload(player, tick);
    return false;
  }
  if (!input.fire || tick < player.nextFireTick) return false;
  if (player.ammo === 0) {
    startReload(player, tick);
    return false;
  }
  player.ammo--;
  player.nextFireTick = tick + FIRE_INTERVAL_TICKS;
  return true;
}
