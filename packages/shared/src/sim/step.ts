import { SPEED_BOOST_MULTIPLIER } from "../constants";
import { resolveShot, type TargetPositions } from "./combat";
import { applyBuy, updateDrops } from "./economy";
import { throwGrenade, updateGrenades } from "./grenades";
import { updateMonsters } from "./monsters";
import { applyMovement } from "./movement";
import { updatePowerups } from "./powerups";
import { regenerateHealth, updateArmorPickups } from "./vitals";
import { respawnPlayer } from "./spawn";
import type { MatchState, PlayerInput } from "./state";
import { finishReload, weaponInput } from "./weapon";

/** Inputs to apply this tick per player id, oldest first (usually one, two when catching up). */
export type InputsByPlayer = ReadonlyMap<number, readonly PlayerInput[]>;

/** Target positions a shooter saw, for lag compensation. Undefined means "use current". */
export type RewindLookup = (shooterId: number) => TargetPositions | undefined;

/**
 * Advances the match by one tick. Mutates and returns `state`. Players act in id order (the
 * order of `state.players`), never in map insertion order, so a player killed by a lower id
 * earlier in the tick cannot fire. Then grenades fly and explode, monsters act in spawn order, then money, armor and power-ups are
 * collected, then health regenerates.
 */
export function step(state: MatchState, inputs: InputsByPlayer, rewind?: RewindLookup): MatchState {
  state.events.length = 0;

  for (const player of state.players) {
    if (player.life === "dead" && player.respawnAtTick !== null && state.tick >= player.respawnAtTick) {
      respawnPlayer(state, player);
    }
    if (player.life === "alive") finishReload(player, state.tick);
  }

  for (const player of state.players) {
    const playerInputs = inputs.get(player.id);
    if (!playerInputs) continue;
    for (const input of playerInputs) {
      if (input.seq > player.lastInputSeq) player.lastInputSeq = input.seq;
      if (player.life !== "alive") continue;
      applyMovement(state.map, player, input, state.tick < player.speedBoostUntilTick ? SPEED_BOOST_MULTIPLIER : 1);
      if (input.buy !== 0) applyBuy(state, player, input.buy);
      if (weaponInput(player, input, state.tick)) resolveShot(state, player, rewind?.(player.id));
      if (input.throwGrenade) throwGrenade(state, player);
    }
  }

  updateGrenades(state);
  updateMonsters(state);
  updateDrops(state);
  updateArmorPickups(state);
  updatePowerups(state);
  regenerateHealth(state);

  state.tick++;
  return state;
}
