import { applyMovement } from "./movement";
import type { MatchState, PlayerInput } from "./state";

/** Inputs to apply this tick per player id, oldest first (usually one, two when catching up). */
export type InputsByPlayer = ReadonlyMap<number, readonly PlayerInput[]>;

/**
 * Advances the match by one tick. Mutates and returns `state`. Inputs are applied in
 * player-id order (the order of `state.players`), never in map insertion order.
 */
export function step(state: MatchState, inputs: InputsByPlayer): MatchState {
  state.events.length = 0;

  for (const player of state.players) {
    const playerInputs = inputs.get(player.id);
    if (!playerInputs) continue;
    for (const input of playerInputs) {
      if (input.seq > player.lastInputSeq) player.lastInputSeq = input.seq;
      if (player.life !== "alive") continue;
      applyMovement(state.map, player, input);
    }
  }

  state.tick++;
  return state;
}
