import {
  ARMOR_PICKUP_RADIUS,
  ARMOR_PICKUP_VALUE,
  ARMOR_RESPAWN_TICKS,
  MAX_ARMOR,
  MAX_HEALTH,
  REGEN_DELAY_TICKS,
  REGEN_INTERVAL_TICKS,
} from "../constants";
import { EventKind, type MatchState } from "./state";

/**
 * Living players with less than full armor take available armor pickups they touch, in id
 * order (ties go to the lowest id). A taken pickup comes back after ARMOR_RESPAWN_TICKS.
 */
export function updateArmorPickups(state: MatchState): void {
  const r2 = ARMOR_PICKUP_RADIUS * ARMOR_PICKUP_RADIUS;
  for (const player of state.players) {
    if (player.life !== "alive" || player.armor >= MAX_ARMOR) continue;
    state.armorPickups.forEach((pickup, index) => {
      if (state.tick < pickup.availableAtTick || player.armor >= MAX_ARMOR) return;
      if ((pickup.x - player.x) ** 2 + (pickup.y - player.y) ** 2 > r2) return;
      player.armor = Math.min(MAX_ARMOR, player.armor + ARMOR_PICKUP_VALUE);
      pickup.availableAtTick = state.tick + ARMOR_RESPAWN_TICKS;
      state.events.push({ kind: EventKind.Armor, a: player.id, b: index, value: 0 });
    });
  }
}

/** Living players who took no damage for REGEN_DELAY_TICKS regain 1 health every REGEN_INTERVAL_TICKS. */
export function regenerateHealth(state: MatchState): void {
  for (const player of state.players) {
    if (player.life !== "alive" || player.health >= MAX_HEALTH) continue;
    const quiet = state.tick - player.lastDamageTick;
    if (quiet >= REGEN_DELAY_TICKS && (quiet - REGEN_DELAY_TICKS) % REGEN_INTERVAL_TICKS === 0) player.health++;
  }
}
