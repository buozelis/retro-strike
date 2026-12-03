import type { PlayerState } from "../src/sim/state";

/** Strips armor so damage numbers in combat tests stay simple. */
export function unarmored(p: PlayerState | null): PlayerState {
  if (!p) throw new Error("player not added");
  p.armor = 0;
  return p;
}
