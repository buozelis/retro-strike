import { MAX_STREAK_BOUNTY, MULTI_KILL_WINDOW_TICKS, SHUTDOWN_MIN_STREAK, STREAK_BOUNTY_PER_KILL } from "../constants";
import { addMoney } from "./economy";
import { EventKind, STREAK_NAMES, type MatchState, type PlayerState } from "./state";

/**
 * Announcer bookkeeping for a player killing another player, emitting events in this order:
 * first blood (the first player kill since the server was last empty); a shutdown bounty when
 * the victim was on a streak of at least SHUTDOWN_MIN_STREAK; a multi-kill when this kill comes
 * within MULTI_KILL_WINDOW_TICKS of the killer's previous one; and the killer's grown streak,
 * announced at STREAK_NAMES lengths. The victim's streak and multi-kill chain are reset by the
 * caller on every death.
 */
export function creditStreakKill(state: MatchState, killer: PlayerState, victim: PlayerState): void {
  if (!state.firstBloodDone) {
    state.firstBloodDone = true;
    state.events.push({ kind: EventKind.FirstBlood, a: killer.id, b: victim.id, value: 0 });
  }
  if (victim.streak >= SHUTDOWN_MIN_STREAK) {
    const bounty = Math.min(MAX_STREAK_BOUNTY, STREAK_BOUNTY_PER_KILL * victim.streak);
    addMoney(killer, bounty);
    state.events.push({ kind: EventKind.Shutdown, a: killer.id, b: victim.id, value: bounty / 10 });
  }
  const chained = killer.multiKill > 0 && state.tick - killer.lastKillTick <= MULTI_KILL_WINDOW_TICKS;
  killer.multiKill = chained ? killer.multiKill + 1 : 1;
  killer.lastKillTick = state.tick;
  if (killer.multiKill >= 2) {
    state.events.push({ kind: EventKind.MultiKill, a: killer.id, b: 0, value: Math.min(255, killer.multiKill) });
  }
  killer.streak++;
  if (STREAK_NAMES[killer.streak] !== undefined) {
    state.events.push({ kind: EventKind.Streak, a: killer.id, b: 0, value: killer.streak });
  }
}
