import { POWERUP_DURATION_TICKS, POWERUP_PICKUP_RADIUS, POWERUP_RESPAWN_TICKS } from "../constants";
import { EventKind, PowerupKind, type MatchState } from "./state";

/**
 * Living players take available power-ups they touch, in id order (ties go to the lowest id),
 * even while the same effect is running: the effect restarts at POWERUP_DURATION_TICKS. A taken
 * power-up comes back after POWERUP_RESPAWN_TICKS.
 */
export function updatePowerups(state: MatchState): void {
  const r2 = POWERUP_PICKUP_RADIUS * POWERUP_PICKUP_RADIUS;
  for (const player of state.players) {
    if (player.life !== "alive") continue;
    state.powerups.forEach((powerup, index) => {
      if (state.tick < powerup.availableAtTick) return;
      if ((powerup.x - player.x) ** 2 + (powerup.y - player.y) ** 2 > r2) return;
      const until = state.tick + POWERUP_DURATION_TICKS;
      if (powerup.kind === PowerupKind.Damage) player.damageBoostUntilTick = until;
      else player.speedBoostUntilTick = until;
      powerup.availableAtTick = state.tick + POWERUP_RESPAWN_TICKS;
      state.events.push({ kind: EventKind.Powerup, a: player.id, b: index, value: powerup.kind });
    });
  }
}
