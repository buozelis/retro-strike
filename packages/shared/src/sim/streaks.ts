import { MAX_STREAK_BOUNTY, SHUTDOWN_MIN_STREAK, STREAK_BOUNTY_PER_KILL } from "../constants";
import { addMoney } from "./economy";
import { EventKind, STREAK_NAMES, type MatchState, type PlayerState } from "./state";

/**
 * Streak bookkeeping for a player killing another player: a victim on a streak of at least
 * SHUTDOWN_MIN_STREAK pays the killer a bounty, and the killer's streak grows, announced at
 * STREAK_NAMES lengths. The victim's streak itself is reset by the caller on every death.
 */
export function creditStreakKill(state: MatchState, killer: PlayerState, victim: PlayerState): void {
  if (victim.streak >= SHUTDOWN_MIN_STREAK) {
    const bounty = Math.min(MAX_STREAK_BOUNTY, STREAK_BOUNTY_PER_KILL * victim.streak);
    addMoney(killer, bounty);
    state.events.push({ kind: EventKind.Shutdown, a: killer.id, b: victim.id, value: bounty / 10 });
  }
  killer.streak++;
  if (STREAK_NAMES[killer.streak] !== undefined) {
    state.events.push({ kind: EventKind.Streak, a: killer.id, b: 0, value: killer.streak });
  }
}
